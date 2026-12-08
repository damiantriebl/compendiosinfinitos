"""Las tablas de los objetos mágicos de la SRD 5.2.1, escritas a mano.

`pdftotext` saca las tablas desordenadas: las columnas salen como renglones sueltos, a veces mezcladas con el texto de
otro objeto o corridas a la página siguiente. Por eso `forge_magic.py`:

1. borra del texto los restos de cada tabla (`JUNK`);
2. arma los párrafos;
3. mete la tabla escrita a mano en su lugar (`TABLES`), como tabla Markdown.

Los valores son los de la SRD 5.2.1, revisados contra el PDF (`pdftotext -layout`). Las tablas tienen las mismas filas
que el PDF; los títulos de tabla del PDF («Cube of Force Faces») no se repiten.
"""

# Los restos de tablas en el texto de `pdftotext`, por objeto (el objeto en cuyo tramo de texto caen, que no siempre es
# el dueño de la tabla). Cada bloque es `(primera línea, última línea)`, los dos incluidos:
# - una línea de 12 caracteres o más se compara por el principio; una más corta, entera;
# - la última es la primera que coincide después de la primera; si es un número, es la cantidad de líneas del bloque.
JUNK: dict[str, list[tuple[str, str | int]]] = {
    "Ammunition of Slaying": [("1d100 01–10 11–15", "Creature Type Fey Fiends")],
    "Amulet of the Planes": [("1d100 01–60 61–70", "Random location on the Astral Plane")],
    # La tabla de palancas del Aparato del cangrejo cae en el texto de la Armadura de resistencia.
    "Armor of Resistance": [
        ("1d10 Damage Type 1 Acid 2 Cold", "1d10 Damage Type 6 Necrotic"),
        ("Apparatus of the Crab Levers", "The rear hatch closes and seals."),
    ],
    "Bag of Beans": [("1d100 01", "A giant beanstalk sprouts")],
    "Bag of Tricks": [("Gray Bag of Tricks", "1d8 Creature 5 Black Bear")],
    "Belt of Giant Strength": [("Belt Belt of Giant Strength (hill)", "25 Very Rare 27 Legendary")],
    "Candle of Invocation": [("1d100 Outer Plane", "96–00 Ysgard")],
    "Carpet of Flying": [("1d100 01–20 21–55", "Fly Speed 80 feet")],
    "Cube of Force": [("Cube of Force Faces", "Charge Cost 1 1 3 4 4 5")],
    "Deck of Illusions": [("Deck of Illusions", "*Stat blocks for these")],
    "Dragon Orb": [("Spell", "Charge Cost 4 1 2 0 3")],
    # «Cold» y «Fire» se repiten adentro de la tabla: se cuentan las líneas.
    "Dragon Scale Mail": [("Dragon", 22)],
    "Efreeti Bottle": [("1d10 Effect", "10 The efreeti understands")],
    "Elemental Gem": [("Gem", "Yellow diamond Earth Elemental")],
    "Feather Token": [("Feather Tokens", "Rarity Uncommon Rare Uncommon")],
    "Figurine of Wondrous Power": [("Giant Fly", "Senses Darkvision 60 ft.")],
    "Hat of Many Spells": [("1d100 Effect", "You pull a magic item out of the hat")],
    "Horn of Valhalla": [("1d100 01– 40 41–75", "Requirement None Proficiency")],
    "Manual of Golems": [("1d20 1–5 6–17 18 19–20", "Cost 65,000 GP")],
    "Mysterious Deck": [
        ("Mysterious Deck", "Skull Star Sun Talons Throne Void"),
        ("Avatar of Death", "Reaping Scythe. Melee Attack Roll"),
    ],
    "Necklace of Prayer Beads": [("1d20 Bead", "Wind Walk")],
    "Ring of Elemental Command": [("Plane Air", "Create or Destroy Water")],
    "Ring of Resistance": [("1d10 Damage Type 1 Acid", "Gemstone Pearl Tourmaline")],
    "Ring of Shooting Stars": [("Number of Lightning Spheres Damage", "2d4")],
    "Robe of Useful Items": [("1d100 01– 08 09–15", "Patch 2 Mastiffs")],
    "Spell Scroll": [("Spell Level Cantrip 1 2 3", "Attack Bonus +7 +9 +9")],
    "Sphere of Annihilation": [("1d100 01–50 51–85", "A spatial rift sends the sphere")],
    "Staff of Fire": [("Spell Burning Hands Fireball", "4")],
    # «4» aparece dos veces en la tabla: se cuentan las líneas.
    "Staff of Frost": [("Spell", 12)],
    "Staff of Healing": [("Spell Cure Wounds", "spell) 2 5")],
    "Staff of Power": [("Spell Cone of Cold Fireball", "Charge Cost 5 5 6 5 2 5 1 1 5")],
    "Staff of Swarming Insects": [("Spell", "5")],
    "Staff of the Magi": [("Spell Arcane Lock", "Charge Cost 0 5 7 0 5 4 2")],
    "Staff of the Woodlands": [("Spell", "6")],
    "Wand of Binding": [("Spell", "2")],
    "Wand of Fear": [("Spell Command", "3")],
    "Wand of Wonder": [("Wand of Wonder Effects", "The creature closest to the chosen point of origin makes")],
}


def _table(header: list[str], rows: list[list[str]]) -> str:
    """Una tabla Markdown: el encabezado, la línea de guiones y una fila por renglón."""
    lines = ["| " + " | ".join(header) + " |", "| " + " | ".join("---" for _ in header) + " |"]
    lines += ["| " + " | ".join(row) + " |" for row in rows]
    return "\n".join(lines)


def _spells(rows: list[tuple[str, str]]) -> str:
    """La tabla de conjuros de un bastón, una varita o el Orbe del dragón."""
    return _table(["Spell", "Charge Cost"], [[spell, cost] for spell, cost in rows])


DAMAGE_TYPES = ["Acid", "Cold", "Fire", "Force", "Lightning", "Necrotic", "Poison", "Psychic", "Radiant", "Thunder"]

# Las tablas de cada objeto: `(ancla, tabla)`. La tabla va después del párrafo que empieza con el ancla (que tiene que ser
# único), o al final si el ancla es `None`. Una tabla puede traer párrafos propios después (una nota al pie), separados
# por una línea en blanco.
TABLES: dict[str, list[tuple[str | None, str]]] = {
    "Ammunition of Slaying": [
        (
            None,
            _table(
                ["1d100", "Creature Type"],
                [
                    ["01–10", "Aberrations"],
                    ["11–15", "Beasts"],
                    ["16–20", "Celestials"],
                    ["21–25", "Constructs"],
                    ["26–35", "Dragons"],
                    ["36–45", "Elementals"],
                    ["46–50", "Humanoids"],
                    ["51–60", "Fey"],
                    ["61–70", "Fiends"],
                    ["71–75", "Giants"],
                    ["76–80", "Monstrosities"],
                    ["81–85", "Oozes"],
                    ["86–90", "Plants"],
                    ["91–00", "Undead"],
                ],
            ),
        )
    ],
    "Amulet of the Planes": [
        (
            None,
            _table(
                ["1d100", "Destination"],
                [
                    ["01–60", "Random location on the plane you named"],
                    [
                        "61–70",
                        "Random location on an Inner Plane determined by rolling 1d6: on a 1, the Plane of Air; on a 2,"
                        " the Plane of Earth; on a 3, the Plane of Fire; on a 4, the Plane of Water; on a 5, the Feywild;"
                        " on a 6, the Shadowfell",
                    ],
                    [
                        "71–80",
                        "Random location on an Outer Plane determined by rolling 1d8: on a 1, Arborea; on a 2, Arcadia;"
                        " on a 3, the Beastlands; on a 4, Bytopia; on a 5, Elysium; on a 6, Mechanus; on a 7, Mount"
                        " Celestia; on an 8, Ysgard",
                    ],
                    [
                        "81–90",
                        "Random location on an Outer Plane determined by rolling 1d8: on a 1, the Abyss; on a 2, Acheron;"
                        " on a 3, Carceri; on a 4, Gehenna; on a 5, Hades; on a 6, Limbo; on a 7, the Nine Hells; on an"
                        " 8, Pandemonium",
                    ],
                    ["91–00", "Random location on the Astral Plane"],
                ],
            ),
        )
    ],
    "Apparatus of the Crab": [
        (
            None,
            _table(
                ["Lever", "Up", "Down"],
                [
                    [
                        "1",
                        "Legs extend, allowing the apparatus to walk and swim.",
                        "Legs retract, reducing the apparatus’s Speed and Swim Speed to 0 and making it unable to"
                        " benefit from bonuses to speed.",
                    ],
                    ["2", "Forward window shutter opens.", "Forward window shutter closes."],
                    ["3", "Side window shutters open (two per side).", "Side window shutters close (two per side)."],
                    ["4", "Two claws extend from the front side of the apparatus.", "The claws retract."],
                    [
                        "5",
                        "Each extended claw makes the following melee attack: +8 to hit, reach 5 ft. Hit: 7 (2d6)"
                        " Bludgeoning damage.",
                        "Each extended claw makes the following melee attack: +8 to hit, reach 5 ft. Hit: The target"
                        " has the Grappled condition (escape DC 15).",
                    ],
                    [
                        "6",
                        "The apparatus walks or swims forward provided its legs are extended.",
                        "The apparatus walks or swims backward provided its legs are extended.",
                    ],
                    [
                        "7",
                        "The apparatus turns 90 degrees counterclockwise provided its legs are extended.",
                        "The apparatus turns 90 degrees clockwise provided its legs are extended.",
                    ],
                    [
                        "8",
                        "Eyelike fixtures emit Bright Light in a 30-foot radius and Dim Light for an additional 30 feet.",
                        "The light turns off.",
                    ],
                    [
                        "9",
                        "The apparatus sinks up to 20 feet if it’s in liquid.",
                        "The apparatus rises up to 20 feet if it’s in liquid.",
                    ],
                    ["10", "The rear hatch unseals and opens.", "The rear hatch closes and seals."],
                ],
            ),
        )
    ],
    "Armor of Resistance": [
        (None, _table(["1d10", "Damage Type"], [[str(n), kind] for n, kind in enumerate(DAMAGE_TYPES, 1)]))
    ],
    "Bag of Beans": [
        (
            None,
            _table(
                ["1d100", "Effect"],
                [
                    [
                        "01",
                        "5d4 toadstools sprout. If a creature eats a toadstool, roll any die. On an odd roll, the eater"
                        " must succeed on a DC 15 Constitution saving throw or take 5d6 Poison damage and have the"
                        " Poisoned condition for 1 hour. On an even roll, the eater gains 5d6 Temporary Hit Points for"
                        " 1 hour.",
                    ],
                    [
                        "02–10",
                        "A geyser erupts and spouts water, beer, mayonnaise, tea, vinegar, wine, or oil (GM’s choice)"
                        " 30 feet into the air for 1d4 minutes.",
                    ],
                    [
                        "11–20",
                        "A Treant sprouts. Roll any die. On an odd roll, the treant is Chaotic Evil. On an even roll,"
                        " the treant is Chaotic Good.",
                    ],
                    [
                        "21–30",
                        "An animate but immobile stone statue in your likeness rises and makes verbal threats against"
                        " you. If you leave it and others come near, it describes you as the most heinous of villains"
                        " and directs the newcomers to find and attack you. If you are on the same plane of existence as"
                        " the statue, it knows where you are. The statue becomes inanimate after 24 hours.",
                    ],
                    [
                        "31–40",
                        "A campfire with green flames springs forth and burns for 24 hours or until it is extinguished.",
                    ],
                    ["41–50", "Three Shrieker Fungi sprout."],
                    [
                        "51–60",
                        "1d4 + 4 bright-pink toads crawl forth. Whenever a toad is touched, it transforms into a Large"
                        " or smaller monster of the GM’s choice that acts in accordance with its alignment and nature."
                        " The monster remains for 1 minute, then disappears in a puff of bright-pink smoke.",
                    ],
                    ["61–70", "A hungry Bulette burrows up and attacks."],
                    [
                        "71–80",
                        "A fruit tree grows. It has 1d10 + 20 fruit, 1d8 of which act as randomly determined potions."
                        " The tree vanishes after 1 hour. Picked fruit remains, retaining any magic for 30 days.",
                    ],
                    [
                        "81–90",
                        "A nest of 1d4 + 3 rainbow-colored eggs springs up. Any creature that eats an egg makes a DC 20"
                        " Constitution saving throw. On a successful save, a creature permanently increases its lowest"
                        " ability score by 1, randomly choosing among equally low scores. On a failed save, the creature"
                        " takes 10d6 Force damage from an internal explosion.",
                    ],
                    [
                        "91–95",
                        "A pyramid with a 60-foot-square base bursts upward. Inside is a burial chamber containing a"
                        " Mummy, a Mummy Lord, or some other Undead of the GM’s choice. Its sarcophagus contains"
                        " treasure of the GM’s choice.",
                    ],
                    [
                        "96–00",
                        "A giant beanstalk sprouts, growing to a height of the GM’s choice. The top leads where the GM"
                        " chooses, such as to a great view, a cloud giant’s castle, or another plane of existence.",
                    ],
                ],
            ),
        )
    ],
    # Las tres tablas del PDF (gris, óxido y canela) en una sola, una columna por color.
    "Bag of Tricks": [
        (
            None,
            _table(
                ["1d8", "Gray Bag of Tricks", "Rust Bag of Tricks", "Tan Bag of Tricks"],
                [
                    ["1", "Weasel", "Rat", "Jackal"],
                    ["2", "Giant Rat", "Owl", "Ape"],
                    ["3", "Badger", "Mastiff", "Baboon"],
                    ["4", "Boar", "Goat", "Axe Beak"],
                    ["5", "Panther", "Giant Goat", "Black Bear"],
                    ["6", "Giant Badger", "Giant Boar", "Giant Weasel"],
                    ["7", "Dire Wolf", "Lion", "Giant Hyena"],
                    ["8", "Giant Elk", "Brown Bear", "Tiger"],
                ],
            ),
        )
    ],
    "Belt of Giant Strength": [
        (
            None,
            _table(
                ["Belt", "Str.", "Rarity"],
                [
                    ["Belt of Giant Strength (hill)", "21", "Rare"],
                    ["Belt of Giant Strength (frost or stone)", "23", "Very Rare"],
                    ["Belt of Giant Strength (fire)", "25", "Very Rare"],
                    ["Belt of Giant Strength (cloud)", "27", "Legendary"],
                    ["Belt of Giant Strength (storm)", "29", "Legendary"],
                ],
            ),
        )
    ],
    "Candle of Invocation": [
        (
            None,
            _table(
                ["1d100", "Outer Plane"],
                [
                    ["01–05", "Abyss"],
                    ["06–10", "Acheron"],
                    ["11–17", "Arborea"],
                    ["18–25", "Arcadia"],
                    ["26–33", "Beastlands"],
                    ["34–41", "Bytopia"],
                    ["42–46", "Carceri"],
                    ["47–54", "Elysium"],
                    ["55–59", "Gehenna"],
                    ["60–64", "Hades"],
                    ["65–69", "Limbo"],
                    ["70–77", "Mechanus"],
                    ["78–85", "Mount Celestia"],
                    ["86–90", "Nine Hells"],
                    ["91–95", "Pandemonium"],
                    ["96–00", "Ysgard"],
                ],
            ),
        )
    ],
    "Carpet of Flying": [
        (
            None,
            _table(
                ["1d100", "Size", "Capacity", "Fly Speed"],
                [
                    ["01–20", "3 ft. × 5 ft.", "200 lb.", "80 feet"],
                    ["21–55", "4 ft. × 6 ft.", "400 lb.", "60 feet"],
                    ["56–80", "5 ft. × 7 ft.", "600 lb.", "40 feet"],
                    ["81–00", "6 ft. × 9 ft.", "800 lb.", "30 feet"],
                ],
            ),
        )
    ],
    "Cube of Force": [
        (
            None,
            _spells(
                [
                    ("Mage Armor", "1"),
                    ("Shield", "1"),
                    ("Tiny Hut", "3"),
                    ("Private Sanctum", "4"),
                    ("Resilient Sphere", "4"),
                    ("Wall of Force", "5"),
                ]
            ),
        )
    ],
    # La tabla lleva su nota al pie como párrafo aparte.
    "Deck of Illusions": [
        (
            None,
            _table(
                ["1d100", "Illusion*"],
                [
                    ["01–03", "Adult Red Dragon"],
                    ["04–06", "Archmage"],
                    ["07–09", "Assassin"],
                    ["10–12", "Bandit Captain"],
                    ["13–15", "Basilisk"],
                    ["16–18", "Berserker"],
                    ["19–21", "Bugbear Warrior"],
                    ["22–24", "Cloud Giant"],
                    ["25–27", "Druid"],
                    ["28–30", "Erinyes"],
                    ["31–33", "Ettin"],
                    ["34–36", "Fire Giant"],
                    ["37–39", "Frost Giant"],
                    ["40–42", "Gnoll Warrior"],
                    ["43–45", "Goblin Warrior"],
                    ["46–48", "Guardian Naga"],
                    ["49–51", "Hill Giant"],
                    ["52–54", "Hobgoblin Warrior"],
                    ["55–57", "Incubus"],
                    ["58–60", "Iron Golem"],
                    ["61–63", "Knight"],
                    ["64–66", "Kobold Warrior"],
                    ["67–69", "Lich"],
                    ["70–72", "Medusa"],
                    ["73–75", "Night Hag"],
                    ["76–78", "Ogre"],
                    ["79–81", "Oni"],
                    ["82–84", "Priest"],
                    ["85–87", "Succubus"],
                    ["88–90", "Troll"],
                    ["91–93", "Veteran Warrior"],
                    ["94–96", "Wyvern"],
                    ["97–00", "The card drawer"],
                ],
            )
            + "\n\n*Stat blocks for these creatures (except the card drawer) appear in “Monsters.”",
        )
    ],
    "Dragon Orb": [
        (
            "Spells. The orb has 7 charges",
            _spells(
                [
                    ("Cure Wounds (level 9 version)", "4"),
                    ("Daylight", "1"),
                    ("Death Ward", "2"),
                    ("Detect Magic", "0"),
                    ("Scrying (save DC 18)", "3"),
                ]
            ),
        )
    ],
    "Dragon Scale Mail": [
        (
            None,
            _table(
                ["Dragon", "Resistance"],
                [
                    ["Black", "Acid"],
                    ["Blue", "Lightning"],
                    ["Brass", "Fire"],
                    ["Bronze", "Lightning"],
                    ["Copper", "Acid"],
                    ["Gold", "Fire"],
                    ["Green", "Poison"],
                    ["Red", "Fire"],
                    ["Silver", "Cold"],
                    ["White", "Cold"],
                ],
            ),
        )
    ],
    "Efreeti Bottle": [
        (
            None,
            _table(
                ["1d10", "Effect"],
                [
                    [
                        "1",
                        "The efreeti attacks you. After fighting for 5 rounds, the efreeti disappears, and the bottle"
                        " loses its magic.",
                    ],
                    [
                        "2–9",
                        "The efreeti understands your languages and obeys your commands for 1 hour, after which it"
                        " returns to the bottle, and a new stopper contains it. The stopper can’t be removed for 24"
                        " hours. The next two times the bottle is opened, the same effect occurs. If the bottle is"
                        " opened a fourth time, the efreeti escapes and disappears, and the bottle loses its magic.",
                    ],
                    [
                        "10",
                        "The efreeti understands your languages and can cast Wish once for you. It disappears when it"
                        " grants the wish or after 1 hour, and the bottle loses its magic.",
                    ],
                ],
            ),
        )
    ],
    "Elemental Gem": [
        (
            None,
            _table(
                ["Gem", "Summoned Elemental"],
                [
                    ["Blue sapphire", "Air Elemental"],
                    ["Emerald", "Water Elemental"],
                    ["Red corundum", "Fire Elemental"],
                    ["Yellow diamond", "Earth Elemental"],
                ],
            ),
        )
    ],
    "Feather Token": [
        (
            None,
            _table(
                ["1d100", "Token", "Rarity"],
                [
                    ["01–20", "Anchor", "Uncommon"],
                    ["21–35", "Bird", "Rare"],
                    ["36–50", "Fan", "Uncommon"],
                    ["51–65", "Swan boat", "Rare"],
                    ["66–90", "Tree", "Uncommon"],
                    ["91–00", "Whip", "Rare"],
                ],
            ),
        )
    ],
    # El bloque de estadísticas de la Mosca gigante, como tabla de dos columnas.
    "Figurine of Wondrous Power": [
        (
            "Ebony Fly (Rare).",
            _table(
                ["Giant Fly", "Large Beast, Unaligned"],
                [
                    ["AC", "11"],
                    ["HP", "19 (3d10 + 3)"],
                    ["Speed", "30 ft., Fly 60 ft."],
                    ["Initiative", "+1 (11)"],
                    ["Str", "14 (mod +2, save +2)"],
                    ["Dex", "13 (mod +1, save +1)"],
                    ["Con", "13 (mod +1, save +1)"],
                    ["Int", "2 (mod −4, save −4)"],
                    ["Wis", "10 (mod +0, save +0)"],
                    ["Cha", "3 (mod −4, save −4)"],
                    ["Senses", "Darkvision 60 ft., Passive Perception 10"],
                    ["Languages", "None"],
                    ["CR", "0 (XP 0; PB +2)"],
                ],
            ),
        )
    ],
    "Hat of Many Spells": [
        (
            None,
            _table(
                ["1d100", "Effect"],
                [
                    [
                        "01–50",
                        "You cast a random spell determined by rolling 1d10: on a 1, Enlarge/Reduce (enlarge effect); on"
                        " a 2, Enlarge/Reduce (reduce effect); on a 3, Faerie Fire; on a 4, Fireball; on a 5, Gust of"
                        " Wind; on a 6, Invisibility (cast on yourself); on a 7, Lightning Bolt; on an 8, Phantasmal"
                        " Force; on a 9, Polymorph; on a 10, Stinking Cloud.",
                    ],
                    [
                        "51–55",
                        "You have the Stunned condition until the end of your next turn, believing something awesome"
                        " just happened.",
                    ],
                    [
                        "56–60",
                        "A harmless swarm of butterflies fills a 10-foot Cube within 30 feet of yourself. The swarm"
                        " disperses after 1 minute.",
                    ],
                    [
                        "61–65",
                        "You pull a nonmagical object out of the hat. Roll 1d4 to determine the object: on a 1, a vial"
                        " of Acid; on a 2, a flask of Alchemist’s Fire; on a 3, a Crowbar; on a 4, a lit Torch.",
                    ],
                    ["66–70", "You suffer a bout of “magic sickness” and have the Poisoned condition for 1 hour."],
                    ["71–75", "You have the Petrified condition until the end of your next turn."],
                    [
                        "76–80",
                        "You pull a nonmagical object out of the hat. Roll 1d4 to determine the object: on a 1, a"
                        " Dagger; on a 2, a Rope with a Grappling Hook tied to one end; on a 3, a bag of Caltrops; on a"
                        " 4, a gem worth 50 GP.",
                    ],
                    [
                        "81–85",
                        "A creature appears in an unoccupied space as close to you as possible. The creature isn’t under"
                        " your control and acts as it normally would, and it disappears after 1 hour or when it drops to"
                        " 0 Hit Points. Roll 1d4 to determine the creature: on a 1, a Camel; on a 2, a Constrictor"
                        " Snake; on a 3, an Elephant; on a 4, a Mule.",
                    ],
                    ["86–90", "A Hostile Swarm of Bats flies out of the hat, occupies your space, and attacks you."],
                    [
                        "91–95",
                        "A vertical, 10-foot-diameter, two-way portal to another plane of existence opens in an"
                        " unoccupied space within 30 feet of you and remains open until the end of your next turn. The"
                        " GM determines where it leads.",
                    ],
                    [
                        "96–00",
                        "You pull a magic item out of the hat. Roll 1d6 to determine the item’s rarity: on a 1–3,"
                        " Common; on a 4–5, Uncommon; on a 6, Rare. The GM chooses the item, which disappears after 1"
                        " hour if it’s not consumed or destroyed before then.",
                    ],
                ],
            ),
        )
    ],
    "Horn of Valhalla": [
        (
            None,
            _table(
                ["1d100", "Horn Type", "Spirits", "Requirement"],
                [
                    ["01–40", "Silver", "2", "None"],
                    ["41–75", "Brass", "3", "Proficiency with all Simple weapons"],
                    ["76–90", "Bronze", "4", "Training with all Medium armor"],
                    ["91–00", "Iron", "5", "Proficiency with all Martial weapons"],
                ],
            ),
        )
    ],
    "Manual of Golems": [
        (
            None,
            _table(
                ["1d20", "Golem", "Time", "Cost"],
                [
                    ["1–5", "Clay Golem", "30 days", "65,000 GP"],
                    ["6–17", "Flesh Golem", "60 days", "50,000 GP"],
                    ["18", "Iron Golem", "120 days", "100,000 GP"],
                    ["19–20", "Stone Golem", "90 days", "80,000 GP"],
                ],
            ),
        )
    ],
    # La tabla de cartas va antes de sus descripciones; el bloque del Avatar de la muerte, al final.
    "Mysterious Deck": [
        (
            "Once a card is drawn",
            _table(
                ["1d100 (13-Card Deck)", "1d100 (22-Card Deck)", "Card"],
                [
                    ["—", "01–05", "Balance"],
                    ["—", "06–10", "Comet"],
                    ["—", "11–14", "Donjon"],
                    ["01–08", "15–18", "Euryale"],
                    ["—", "19–23", "Fates"],
                    ["09–16", "24–27", "Flames"],
                    ["—", "28–31", "Fool"],
                    ["—", "32–36", "Gem"],
                    ["17–24", "37–41", "Jester"],
                    ["25–32", "42–46", "Key"],
                    ["33–40", "47–51", "Knight"],
                    ["41–48", "52–56", "Moon"],
                    ["—", "57–60", "Puzzle"],
                    ["49–56", "61–64", "Rogue"],
                    ["57–64", "65–68", "Ruin"],
                    ["—", "69–73", "Sage"],
                    ["65–72", "74–77", "Skull"],
                    ["73–80", "78–82", "Star"],
                    ["81–88", "83–87", "Sun"],
                    ["—", "88–91", "Talons"],
                    ["89–96", "92–96", "Throne"],
                    ["97–00", "97–00", "Void"],
                ],
            ),
        ),
        (
            None,
            _table(
                ["Avatar of Death", "Medium Undead, Neutral evil"],
                [
                    ["AC", "20"],
                    ["HP", "Half the HP maximum of its summoner"],
                    ["Speed", "60 ft., Fly 60 ft. (hover)"],
                    ["Initiative", "+3 (13)"],
                    ["Str", "16 (mod +3, save +3)"],
                    ["Dex", "16 (mod +3, save +3)"],
                    ["Con", "16 (mod +3, save +3)"],
                    ["Int", "16 (mod +3, save +3)"],
                    ["Wis", "16 (mod +3, save +3)"],
                    ["Cha", "16 (mod +3, save +3)"],
                    [
                        "Immunities",
                        "Necrotic, Poison; Charmed, Exhaustion, Frightened, Paralyzed, Petrified, Poisoned, Unconscious",
                    ],
                    ["Senses", "Truesight 60 ft., Passive Perception 13"],
                    ["Languages", "All languages known to its summoner"],
                    ["CR", "None (XP 0; PB equals its summoner’s)"],
                    [
                        "Trait: Incorporeal Movement",
                        "The avatar can move through other creatures and objects as if they were Difficult Terrain. It"
                        " takes 5 (1d10) Force damage if it ends its turn inside an object.",
                    ],
                    [
                        "Action: Multiattack",
                        "The avatar makes a number of Reaping Scythe attacks equal to half the summoner’s Proficiency"
                        " Bonus (rounded up).",
                    ],
                    [
                        "Action: Reaping Scythe",
                        "Melee Attack Roll: Automatic hit, reach 5 ft. Hit: 7 (1d8 + 3) Slashing damage plus 4 (1d8)"
                        " Necrotic damage.",
                    ],
                ],
            ),
        ),
    ],
    "Necklace of Prayer Beads": [
        (
            None,
            _table(
                ["1d20", "Bead", "Spell"],
                [
                    ["1–6", "Bead of Blessing", "Bless"],
                    ["7–12", "Bead of Curing", "Cure Wounds (level 2 version)"],
                    ["13–16", "Bead of Favor", "Greater Restoration"],
                    ["17–18", "Bead of Smiting", "Shining Smite"],
                    ["19", "Bead of Summons", "Guardian of Faith"],
                    ["20", "Bead of Wind Walking", "Wind Walk"],
                ],
            ),
        )
    ],
    "Ring of Elemental Command": [
        (
            None,
            _table(
                ["Plane", "Spells (Charges)"],
                [
                    [
                        "Air",
                        "Chain Lightning (3 charges), Feather Fall (0 charges), Gust of Wind (2 charges), Wind Wall (1"
                        " charge)",
                    ],
                    [
                        "Earth",
                        "Earthquake (5 charges), Stone Shape (2 charges), Stoneskin (3 charges), Wall of Stone (3"
                        " charges)",
                    ],
                    ["Fire", "Burning Hands (1 charge), Fireball (2 charges), Fire Storm (4 charges), Wall of Fire (3 charges)"],
                    [
                        "Water",
                        "Create or Destroy Water (1 charge), Ice Storm (2 charges), Tsunami (5 charges), Wall of Ice (3"
                        " charges), Water Walk (2 charges)",
                    ],
                ],
            ),
        )
    ],
    "Ring of Resistance": [
        (
            None,
            _table(
                ["1d10", "Damage Type", "Gemstone"],
                [
                    [str(n), kind, gem]
                    for n, (kind, gem) in enumerate(
                        zip(
                            DAMAGE_TYPES,
                            ["Pearl", "Tourmaline", "Garnet", "Sapphire", "Citrine", "Jet", "Amethyst", "Jade", "Topaz", "Spinel"],
                        ),
                        1,
                    )
                ],
            ),
        )
    ],
    "Ring of Shooting Stars": [
        (
            "As a Bonus Action, you can move each sphere",
            _table(
                ["Number of Lightning Spheres", "Damage"],
                [["1", "4d12"], ["2", "5d4"], ["3", "2d6"], ["4", "2d4"]],
            ),
        )
    ],
    "Robe of Useful Items": [
        (
            None,
            _table(
                ["1d100", "Patch"],
                [
                    ["01–08", "Bag of 100 GP"],
                    ["09–15", "Silver coffer (1 foot long, 6 inches wide and deep) worth 500 GP"],
                    [
                        "16–22",
                        "Iron door (up to 10 feet wide and 10 feet high, barred on one side of your choice), which you"
                        " can place in an opening you can reach; it conforms to fit the opening, attaching and hinging"
                        " itself",
                    ],
                    ["23–30", "10 gems worth 100 GP each"],
                    ["31–44", "Wooden ladder (24 feet long)"],
                    ["45–51", "Riding Horse with a Riding Saddle"],
                    ["52–59", "Open pit (a 10-foot Cube), which you can place on the ground within 10 feet of yourself"],
                    ["60–68", "4 Potions of Healing"],
                    ["69–75", "Rowboat (12 feet long)"],
                    ["76–83", "Spell Scroll containing one spell of level 1, 2, or 3 (your choice)"],
                    ["84–90", "2 Mastiffs"],
                    [
                        "91–96",
                        "Window (2 feet by 4 feet, up to 2 feet deep), which you can place on a vertical surface you can"
                        " reach",
                    ],
                    ["97–00", "Portable Ram"],
                ],
            ),
        )
    ],
    "Spell Scroll": [
        (
            "The level of the spell on the scroll determines",
            _table(
                ["Spell Level", "Rarity", "Save DC", "Attack Bonus"],
                [
                    ["Cantrip", "Common", "13", "+5"],
                    ["1", "Common", "13", "+5"],
                    ["2", "Uncommon", "13", "+5"],
                    ["3", "Uncommon", "15", "+7"],
                    ["4", "Rare", "15", "+7"],
                    ["5", "Rare", "17", "+9"],
                    ["6", "Very Rare", "17", "+9"],
                    ["7", "Very Rare", "18", "+10"],
                    ["8", "Very Rare", "18", "+10"],
                    ["9", "Legendary", "19", "+11"],
                ],
            ),
        )
    ],
    "Sphere of Annihilation": [
        (
            None,
            _table(
                ["1d100", "Result"],
                [
                    ["01–50", "The sphere is destroyed."],
                    ["51–85", "The sphere moves through the portal or into the extradimensional space."],
                    [
                        "86–00",
                        "A spatial rift sends the sphere and each creature and object within 180 feet of the sphere to"
                        " a random plane of existence.",
                    ],
                ],
            ),
        )
    ],
    "Staff of Fire": [
        (
            "Spells. The staff has 10 charges",
            _spells([("Burning Hands", "1"), ("Fireball", "3"), ("Wall of Fire", "4")]),
        )
    ],
    "Staff of Frost": [
        (
            "Spells. The staff has 10 charges",
            _spells([("Cone of Cold", "5"), ("Fog Cloud", "1"), ("Ice Storm", "4"), ("Wall of Ice", "4")]),
        )
    ],
    "Staff of Healing": [
        (
            "This staff has 10 charges",
            _spells(
                [
                    ("Cure Wounds", "1 charge per spell level (maximum 4 for a level 4 spell)"),
                    ("Lesser Restoration", "2"),
                    ("Mass Cure Wounds", "5"),
                ]
            ),
        )
    ],
    "Staff of Power": [
        (
            "Spells. While holding the staff",
            _spells(
                [
                    ("Cone of Cold", "5"),
                    ("Fireball (level 5 version)", "5"),
                    ("Globe of Invulnerability", "6"),
                    ("Hold Monster", "5"),
                    ("Levitate", "2"),
                    ("Lightning Bolt (level 5 version)", "5"),
                    ("Magic Missile", "1"),
                    ("Ray of Enfeeblement", "1"),
                    ("Wall of Force", "5"),
                ]
            ),
        )
    ],
    "Staff of Swarming Insects": [
        ("Spells. While holding the staff", _spells([("Giant Insect", "4"), ("Insect Plague", "5")])),
    ],
    "Staff of the Magi": [
        (
            "Spells. While holding the staff",
            _spells(
                [
                    ("Arcane Lock", "0"),
                    ("Conjure Elemental", "7"),
                    ("Detect Magic", "0"),
                    ("Dispel Magic", "3"),
                    ("Enlarge/Reduce", "0"),
                    ("Fireball (level 7 version)", "7"),
                    ("Flaming Sphere", "2"),
                    ("Ice Storm", "4"),
                    ("Invisibility", "2"),
                    ("Knock", "2"),
                    ("Light", "0"),
                    ("Lightning Bolt (level 7 version)", "7"),
                    ("Mage Hand", "0"),
                    ("Passwall", "5"),
                    ("Plane Shift", "7"),
                    ("Protection from Evil and Good", "0"),
                    ("Telekinesis", "5"),
                    ("Wall of Fire", "4"),
                    ("Web", "2"),
                ]
            ),
        )
    ],
    "Staff of the Woodlands": [
        (
            "Spells. While holding the staff",
            _spells(
                [
                    ("Animal Friendship", "1"),
                    ("Awaken", "5"),
                    ("Barkskin", "2"),
                    ("Locate Animals or Plants", "2"),
                    ("Pass without Trace", "2"),
                    ("Speak with Animals", "1"),
                    ("Speak with Plants", "3"),
                    ("Wall of Thorns", "6"),
                ]
            ),
        )
    ],
    "Wand of Binding": [
        ("Spells. While holding the wand", _spells([("Hold Monster", "5"), ("Hold Person", "2")])),
    ],
    "Wand of Fear": [
        (
            "Spells. While holding the wand",
            _spells([("Command (“flee” or “grovel” only)", "1"), ("Fear (60-foot Cone)", "3")]),
        )
    ],
    "Wand of Wonder": [
        (
            None,
            _table(
                ["1d100", "Effect"],
                [
                    [
                        "01–20",
                        "You cast a spell originating from the chosen point. Roll 1d10 to determine the spell: on a 1–2,"
                        " Darkness; on a 3–4, Faerie Fire; on a 5–6, Fireball; on a 7–8, Slow; on a 9–10, Stinking"
                        " Cloud.",
                    ],
                    [
                        "21–25",
                        "Nothing happens at the chosen point of origin. Instead, you have the Stunned condition until"
                        " the start of your next turn, believing something awesome just happened.",
                    ],
                    [
                        "26–30",
                        "You cast Gust of Wind. The Line created by the spell extends from you to the chosen point of"
                        " origin.",
                    ],
                    ["31–35", "Nothing happens at the chosen point of origin. Instead, you take 1d6 Psychic damage."],
                    [
                        "36–40",
                        "Heavy rain falls for 1 minute in a 120-foot-high, 60-foot-radius Cylinder centered on the"
                        " chosen point of origin. During that time, the area of effect is Lightly Obscured.",
                    ],
                    [
                        "41–45",
                        "A cloud of 600 oversized butterflies fills a 60-foot-high, 30-foot-radius Cylinder centered on"
                        " the chosen point of origin. The butterflies remain for 10 minutes, during which time the area"
                        " of effect is Heavily Obscured.",
                    ],
                    [
                        "46–50",
                        "You cast Lightning Bolt. The Line created by the spell extends from you to the chosen point of"
                        " origin.",
                    ],
                    [
                        "51–55",
                        "The creature closest to the chosen point of origin is enlarged as if you had cast"
                        " Enlarge/Reduce on it. If the target isn’t you and can’t be affected by that spell, you become"
                        " the target instead.",
                    ],
                    [
                        "56–60",
                        "A magically formed creature appears in an unoccupied space as close to the chosen point of"
                        " origin as possible. The creature isn’t under your control, acts as it normally would, and"
                        " disappears after 1 hour or when it drops to 0 Hit Points. Roll 1d4 to determine which creature"
                        " appears. On a 1, a Rhinoceros appears; on a 2, an Elephant appears; and on a 3–4, a Rat"
                        " appears.",
                    ],
                    [
                        "61–64",
                        "Grass covers a 60-foot-radius circle of ground, with the center of that circle as close to the"
                        " chosen point of origin as possible. Grass that’s already there grows to ten times its normal"
                        " size and remains overgrown for 1 minute.",
                    ],
                    [
                        "65–68",
                        "An object of the GM’s choice disappears into the Ethereal Plane. The object must be neither"
                        " worn nor carried, within 120 feet of the chosen point of origin, and no larger than 10 feet in"
                        " any dimension. If there are no such objects in range, nothing happens.",
                    ],
                    [
                        "69–72",
                        "Nothing happens at the chosen point of origin. Instead, you shrink as if you had cast"
                        " Enlarge/Reduce on yourself and remain in that state for 1 minute.",
                    ],
                    [
                        "73–77",
                        "Leaves grow from the creature nearest to the chosen point of origin. Unless they are picked off,"
                        " the leaves turn brown and fall off after 24 hours.",
                    ],
                    [
                        "78–82",
                        "Nothing happens at the chosen point of origin. Instead, a burst of colorful, shimmering light"
                        " extends from you in a 30-foot Emanation. Each creature in the area must succeed on a DC 15"
                        " Constitution saving throw or have the Blinded condition for 1 minute. A creature repeats the"
                        " save at the end of each of its turns, ending the effect on itself on a success.",
                    ],
                    ["83–87", "Nothing happens at the chosen point of origin. Instead, you cast Invisibility on yourself."],
                    [
                        "88–92",
                        "Nothing happens at the chosen point of origin. Instead, a stream of 1d4 × 10 gems, each worth 1"
                        " GP, shoots from the wand’s tip in a Line 30 feet long and 5 feet wide toward the chosen point"
                        " of origin. Each gem deals 1 Bludgeoning damage, and the total damage of the gems is divided"
                        " equally among all creatures in the Line.",
                    ],
                    [
                        "93–97",
                        "You cast Polymorph, targeting the creature closest to the chosen point of origin. Roll 1d4 to"
                        " determine the target’s new form. On a 1, the new form is a Black Bear; on a 2, the new form is"
                        " a Giant Wasp; on a 3–4, the new form is a Frog.",
                    ],
                    [
                        "98–00",
                        "The creature closest to the chosen point of origin makes a DC 15 Constitution saving throw. On"
                        " a failed save, the creature has the Restrained condition and begins to turn to stone. While"
                        " Restrained in this way, the creature repeats the save at the end of its next turn. On a"
                        " successful save, the effect ends. On a failed save, the creature has the Petrified condition"
                        " instead of the Restrained condition. The petrification lasts until the creature is freed by"
                        " the Greater Restoration spell or similar magic.",
                    ],
                ],
            ),
        )
    ],
}
