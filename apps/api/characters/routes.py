"""CRUD de personajes en `/personajes`. Las rutas van en español; las claves JSON, en inglés.

Todas piden sesión (`CurrentUser`) y cada usuario ve y edita solo los suyos. Un personaje ajeno responde 404, no
403: así no se puede averiguar qué ids existen.

Los endpoints son síncronos: FastAPI los corre en su threadpool, así la sesión de SQLModel no bloquea el loop.
"""

import secrets
import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, status
from sqlmodel import col, select

from accounts.quota import ensure_account
from auth import CurrentUser
from catalog.lookup import CatalogOut, catalog_for
from db import SessionDep, like_pattern
from embedder import EmbedderDep
from portraits.deps import StorageDep
from portraits.models import CharacterPortrait, PortraitRead, to_read
from portraits.service import discard

from .embeddings import SessionFactoryDep, refresh_embedding_task
from .models import Character, CharacterCreate, CharacterRead, CharacterSummary, Locale, ShareLink, utc_now
from .similar import SimilarCharacter, similar_characters
from .summary import summarize

router = APIRouter(prefix="/personajes", tags=["characters"])


class CharacterDetail(CharacterRead):
    """`GET /personajes/{id}`: el personaje y el `catalog` con los conjuros y dotes que referencia por id, para que
    la hoja muestre sus nombres. Vive acá y no en `models.py` porque `catalog` ya importa de `characters.models`.

    `portrait` es el estado de su retrato (null si nunca se pidió). La imagen se pide a `GET /personajes/{id}/retrato`.
    """

    catalog: CatalogOut
    portrait: PortraitRead | None = None


def get_owned_or_404(session: SessionDep, character_id: uuid.UUID, user: CurrentUser) -> Character:
    character = session.get(Character, character_id)
    if character is None or character.owner_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Personaje no encontrado.")
    return character


@router.post("", status_code=status.HTTP_201_CREATED, response_model=CharacterRead)
def create_character(
    body: CharacterCreate,
    user: CurrentUser,
    session: SessionDep,
    tasks: BackgroundTasks,
    open_session: SessionFactoryDep,
    embedder: EmbedderDep,
) -> Character:
    # La cuenta tiene que existir antes por la FK de `owner_id`.
    ensure_account(session, user.id, utc_now())
    character = Character(**summarize(body.payload), owner_id=user.id, locale=body.locale, payload=body.payload)
    session.add(character)
    session.commit()
    session.refresh(character)
    # El vector para «personajes parecidos», después de responder: guardar no espera a OpenAI.
    tasks.add_task(refresh_embedding_task, character.id, open_session, embedder)
    return character


@router.get("", response_model=list[CharacterSummary])
def list_characters(
    user: CurrentUser,
    session: SessionDep,
    name: Annotated[str | None, Query(max_length=100, description="Parte del nombre, sin distinguir mayúsculas.")] = None,
    cls: Annotated[str | None, Query(max_length=40, description="Id de clase en inglés: `wizard`.")] = None,
    species: Annotated[str | None, Query(max_length=80, description="Id de especie en inglés o texto homebrew.")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[Character]:
    query = select(Character).where(Character.owner_id == user.id)
    if name:
        query = query.where(col(Character.name).ilike(like_pattern(name), escape="\\"))
    if cls:
        # `class_ids @> ARRAY['wizard']`: también encuentra multiclases.
        query = query.where(col(Character.class_ids).contains([cls]))
    if species:
        query = query.where(Character.species == species)
    query = query.order_by(col(Character.created_at).desc(), col(Character.id)).offset(offset).limit(limit)
    return list(session.exec(query).all())


@router.get("/{character_id}", response_model=CharacterDetail)
def read_character(
    character_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    locale: Annotated[Locale | None, Query(description="Idioma del `catalog`; por defecto, el del personaje.")] = None,
) -> CharacterDetail:
    character = get_owned_or_404(session, character_id, user)
    catalog = catalog_for(session, character.payload, locale or character.locale, character.owner_id)
    portrait = to_read(session.get(CharacterPortrait, character_id))
    return CharacterDetail.model_validate(character, update={"catalog": catalog, "portrait": portrait})


@router.put("/{character_id}", response_model=CharacterRead)
def replace_character(
    character_id: uuid.UUID,
    body: CharacterCreate,
    user: CurrentUser,
    session: SessionDep,
    tasks: BackgroundTasks,
    open_session: SessionFactoryDep,
    embedder: EmbedderDep,
) -> Character:
    character = get_owned_or_404(session, character_id, user)
    # Reemplazo completo: las columnas derivadas se recalculan del payload nuevo.
    character.sqlmodel_update({**summarize(body.payload), "locale": body.locale, "payload": body.payload})
    character.updated_at = utc_now()
    session.add(character)
    session.commit()
    session.refresh(character)
    # Si el texto que se embebe no cambió (se tocó el equipo, no la historia), la tarea no llama a OpenAI.
    tasks.add_task(refresh_embedding_task, character.id, open_session, embedder)
    return character


@router.get("/{character_id}/parecidos", response_model=list[SimilarCharacter])
def list_similar(
    character_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    tasks: BackgroundTasks,
    open_session: SessionFactoryDep,
    embedder: EmbedderDep,
    limite: Annotated[int, Query(ge=1, le=12)] = 6,
) -> list[SimilarCharacter]:
    """Los personajes más parecidos a uno mío: míos o publicados por otros usuarios. Vacío si todavía no tiene vector
    (guardado antes de los vectores, o falló OpenAI): se pide en segundo plano y aparece en la próxima visita."""
    get_owned_or_404(session, character_id, user)
    similar = similar_characters(session, character_id, user.id, limite)
    if similar is None:
        tasks.add_task(refresh_embedding_task, character_id, open_session, embedder)
        return []
    return similar


@router.delete("/{character_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_character(character_id: uuid.UUID, user: CurrentUser, session: SessionDep, storage: StorageDep) -> None:
    character = get_owned_or_404(session, character_id, user)
    portrait = session.get(CharacterPortrait, character_id)
    path = portrait.storage_path if portrait else None
    # ON DELETE CASCADE se lleva la fila del retrato; el archivo hay que borrarlo aparte, con el personaje ya borrado.
    session.delete(character)
    session.commit()
    if path is not None:
        discard(storage, path)


@router.post("/{character_id}/compartir", response_model=ShareLink)
def share_character(character_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> ShareLink:
    """Activa el link para compartir. Si ya estaba compartido devuelve el mismo token: el link que se mandó sigue
    andando."""
    character = get_owned_or_404(session, character_id, user)
    _ensure_share_token(character)
    session.add(character)
    session.commit()
    session.refresh(character)
    assert character.share_token is not None
    return ShareLink(share_token=character.share_token)


def _ensure_share_token(character: Character) -> None:
    if character.share_token is None:
        # 16 bytes → 22 caracteres URL-safe: imposible de adivinar, cabe en `String(32)`.
        character.share_token = secrets.token_urlsafe(16)


@router.delete("/{character_id}/compartir", status_code=status.HTTP_204_NO_CONTENT)
def unshare_character(character_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> None:
    """Deja de compartir: el link deja de funcionar. También despublica: una sugerencia sin link no tendría a dónde
    llevar. No toca `updated_at`, porque el personaje no cambió."""
    character = get_owned_or_404(session, character_id, user)
    if character.share_token is not None or character.published_at is not None:
        character.share_token = None
        character.published_at = None
        session.add(character)
        session.commit()


@router.post("/{character_id}/publicar", response_model=ShareLink)
def publish_character(character_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> ShareLink:
    """Publica: aparece en los «personajes parecidos» de otros usuarios, que lo abren por su link compartido (se crea
    si no había). Si ya estaba publicado, conserva la fecha y el link."""
    character = get_owned_or_404(session, character_id, user)
    _ensure_share_token(character)
    if character.published_at is None:
        character.published_at = utc_now()
    session.add(character)
    session.commit()
    session.refresh(character)
    assert character.share_token is not None
    return ShareLink(share_token=character.share_token)


@router.delete("/{character_id}/publicar", status_code=status.HTTP_204_NO_CONTENT)
def unpublish_character(character_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> None:
    """Deja de aparecer en las sugerencias de otros. El link compartido sigue andando: se corta aparte."""
    character = get_owned_or_404(session, character_id, user)
    if character.published_at is not None:
        character.published_at = None
        session.add(character)
        session.commit()
