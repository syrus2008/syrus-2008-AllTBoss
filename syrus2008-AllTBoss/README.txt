AllTBoss — README
====================

English
-------

Overview
• Choose which bosses can spawn on each map and how often.
• Optionally add Raiders, Rogues, Bloodhounds, and Crazed Scavs.
• Optional Boss Hordes for chaotic raids.

Included example configs (configs/)
• Default: Sets vanilla bosses on their maps to 100% spawn chance. No other changes.
• Spicy: 20% chance for every boss on every map, plus 20% chance to add a Raider/Rogue/Bloodhound/Crazed Scav group, and a random boss horde (3–7 bosses).
• BossesWithFriends: Vanilla bosses at 100% and each brings a friend.
• Horde: A set of tailor-made boss hordes (also a good template to build your own).

How to use examples
1) Pick a sample config from configs/.
2) Copy it over the files in config/ to overwrite.
3) Start the server.

Key configuration (config/config.json)
• debug: Print computed boss waves to the server log. (true/false)
• keepOriginalBossZones: Restrict boss spawn zones to the maps’ original boss zones. (true/false)
• randomizeBossZonesEachRaid: When keepOriginalBossZones = false, each boss is assigned a single zone. If true, re-select zones after every raid for fresh locations. (true/false)
• shuffleBossOrder: Randomize boss array order to reduce predictable spawn timing. (true/false)

Raiders/Rogues sections
• removeRaiders / removeRogues: Remove any vanilla Raider/Rogue groups in original waves. (true/false)
• boostRaiders / boostRogues:
  – enabled: Apply the settings below. (true/false)
  – chance: Chance each group spawns. (0–100)
  – time: -1 to spawn on raid start; otherwise seconds after load/event. (number)
  – escortAmount: Number of bots in each group. (number)

Adding extra groups
• addRaiders / addRogues / addBloodhounds / addCrazedScavs:
  – enabled: Enable per-map settings. (true/false)
  – Per map: amount (number), chance (0–100), time (-1 or seconds), escortAmount (number)

Per-map boss settings (maps)
• enabled: Apply settings for this map. (true/false)
• Per boss: amount (number), chance (0–100)

Horde configuration (config/hordeConfig.json)
• hordesEnabled: Enable boss hordes system. (true/false)
• Build custom hordes by listing a main boss with supports, amounts, and chances.

Notes
• This mod does not change AI behavior—only when/where/how many bosses spawn.
• Some spawn combos are intentionally challenging—tune chances to taste.

— — — — — — — — — — — — — — — — — — —

Français
--------

Présentation
• Choisissez quels boss peuvent apparaître sur chaque carte et à quelle fréquence.
• Ajoutez en option des Raiders, Rogues, Bloodhounds et Crazed Scavs.
• Hordes de boss en option pour des raids chaotiques.

Configs d’exemple incluses (configs/)
• Default : Les boss vanilla de chaque carte ont 100% de chance d’apparition. Pas d’autres changements.
• Spicy : 20% de chance pour chaque boss sur chaque carte, +20% pour ajouter un groupe Raider/Rogue/Bloodhound/Crazed Scav, et une horde aléatoire (3–7 boss).
• BossesWithFriends : Les boss vanilla à 100% et chacun vient avec un ami.
• Horde : Des hordes préconfigurées (bon modèle pour créer les vôtres).

Comment utiliser les exemples
1) Choisissez un exemple dans configs/.
2) Copiez-le par-dessus les fichiers du dossier config/ pour les remplacer.
3) Lancez le serveur.

Principales options (config/config.json)
• debug : Affiche les vagues de boss calculées dans le log serveur. (true/false)
• keepOriginalBossZones : Limite les zones d’apparition aux zones de boss d’origine. (true/false)
• randomizeBossZonesEachRaid : Si keepOriginalBossZones = false, chaque boss reçoit une zone unique. Si true, les zones sont re-sélectionnées après chaque raid pour varier les positions. (true/false)
• shuffleBossOrder : Mélange l’ordre du tableau des boss pour réduire la prédictibilité. (true/false)

Sections Raiders/Rogues
• removeRaiders / removeRogues : Supprime les groupes vanilla présents. (true/false)
• boostRaiders / boostRogues :
  – enabled : Active les réglages ci-dessous. (true/false)
  – chance : Chance d’apparition de chaque groupe. (0–100)
  – time : -1 pour spawn au chargement ; sinon secondes après chargement/événement. (nombre)
  – escortAmount : Nombre de bots par groupe. (nombre)

Ajout de groupes supplémentaires
• addRaiders / addRogues / addBloodhounds / addCrazedScavs :
  – enabled : Active les réglages par carte. (true/false)
  – Par carte : amount (nombre), chance (0–100), time (-1 ou secondes), escortAmount (nombre)

Réglages par carte (maps)
• enabled : Active les réglages pour cette carte. (true/false)
• Par boss : amount (nombre), chance (0–100)

Configuration des hordes (config/hordeConfig.json)
• hordesEnabled : Active le système de hordes. (true/false)
• Créez vos hordes personnalisées en listant un boss principal avec ses soutiens, quantités et chances.

Notes
• Le mod ne change pas l’IA—seulement quand/où/combien de boss apparaissent.
• Certains réglages sont volontairement difficiles—adaptez les chances selon vos préférences.

maps :

	Has a list of maps with the following options.

		enabled : if true, will apply the following settings for the map. (true / false)
		
		addRandomHorde : adds random hordes with the following settings

			enabled : if true, will apply the following settings for the map. (true / false)
			numberToGenerate : the number of boss hordes to generate. (number)
			minimumSupports : the minimum number of bosses to support the main boss (number)
			maximumSupports : the maximum number of bosses to support the main boss (number >= minimumSupports)

		bossList : A list of each boss, which will serve as the leader for each group, with the following options.

			amount : The amount of hordes to add. (number)
			chance : The chance for the horde to spawn. (number 0 - 100)
			escorts : Here you must put a list of the bosses you wish to spawn separated with comma's with no spaces.
				available options are Knight, Gluhar, Shturman, Sanitar, Reshala, Zryachiy, Kaban, Killa and Tagilla
				if you wanted Killa and Tagilla as escort you would put "Killa,Tagilla" for example (string)
			escortAmount : Here you must put a list of the number of each supporting boss to spawn separated with comma's with no spaces.
				following the above example, if you wanted 2 Killa and 4 Tagilla to support you would put "2,4" (string)
