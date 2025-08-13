import type { DependencyContainer } from 'tsyringe'
import type { ILogger } from '@spt/models/spt/utils/ILogger'
import type { IPostDBLoadMod } from '@spt/models/external/IPostDBLoadMod'
import type { IPreSptLoadMod } from "@spt/models/external/IPreSptLoadMod"
import type { DatabaseServer } from '@spt/servers/DatabaseServer'
import type { StaticRouterModService } from "@spt/services/mod/staticRouter/StaticRouterModService"
import type { PreSptModLoader } from "@spt/loaders/PreSptModLoader"
import type { DynamicRouterModService } from "@spt/services/mod/dynamicRouter/DynamicRouterModService"
import * as fs from 'fs'
import * as path from 'path'

// Minimal Node globals declarations to satisfy TS without @types/node
// (runtime uses Node, so these exist when executed)
declare const __dirname: string
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare function require(name: string): any
// Minimal process declaration for TS
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const process: any

class AllTheBoss implements IPostDBLoadMod, IPreSptLoadMod
{
  private container: DependencyContainer
  private config = require('../config/config.json')
  private hordeConfig = require('../config/hordeConfig.json')
  private logger: ILogger
  private sniperFinder = new RegExp(/.*(snip).*/i)

  private bossDictionary = {
    'Knight': 'bossKnight',
    'Gluhar': 'bossGluhar',
    'Shturman': 'bossKojaniy',
    'Sanitar': 'bossSanitar',
    'Reshala': 'bossBully',
    'Killa': 'bossKilla',
    'Tagilla': 'bossTagilla',
    'Zryachiy': 'bossZryachiy',
    'Kaban': 'bossBoar',
    'Kolontay': 'bossKolontay',
    'Partisan': 'bossPartisan',
    'Cultist': 'sectantPriest'
  }

  private mapDictionary = {
    'Customs': 'bigmap',
    'FactoryDay': 'factory4_day',
    'FactoryNight': 'factory4_night',
    'Interchange': 'interchange',
    'Laboratory': 'laboratory',
    'Reserve': 'rezervbase',
    'Shoreline': 'shoreline',
    'Woods': 'woods',
    'Lighthouse': 'lighthouse',
    'Streets': 'tarkovstreets',
    'GroundZero': 'sandbox_high'
  }

  private zoneList: string[] = []
  private originalZones: string[] = []
  private bossList: any[] = []
  private bossNames: string[] = []
  private raider: any[] = []
  private rogue: any[] = []
  private crazed: any[] = []
  private bloodhound: any[] = []
  private thisMap: any[] = []

  /**
   * Parcourt les configurations, ajoute les boss nécessaires à thisMap[] puis fusionne avec BossLocationSpawn[] de la carte
   * @param container conteneur
   */
  public postDBLoad(container: DependencyContainer): void
  {
    this.container = container
    this.logger = this.container.resolve<ILogger>('WinstonLogger')
    const databaseServer = this.container.resolve<DatabaseServer>('DatabaseServer')
    const locations = databaseServer.getTables().locations
    
    // Vérifions si les maps existent toujours comme prévu
    for (const mapKey in this.mapDictionary) {
      const locationKey = this.mapDictionary[mapKey]
      if (!locations[locationKey] || !locations[locationKey].base) {
        this.logger.error(`[AllTheBoss] Location not found: ${locationKey}`)
      }
    }

    this.populateBossList(locations)
    this.cloneSubBoss('raider', locations)
    this.cloneSubBoss('rogue', locations)
    this.cloneSubBoss('bloodhound', locations)
    this.cloneSubBoss('crazed', locations)
    
    for (const eachMap in this.config.maps)
    {
      // Vérifier si la map existe
      if (!this.mapDictionary[eachMap]) {
        this.logger.error(`[AllTheBoss] Map not found in mapDictionary: ${eachMap}`)
        continue
      }
      
      const locationKey = this.mapDictionary[eachMap]
      if (!locations[locationKey]) {
        this.logger.error(`[AllTheBoss] Location not found in database: ${locationKey}`)
        continue
      }

      this.populateZoneList(eachMap, locations)

      if(this.config.keepOriginalBossZones === true)
      {
        this.populateOriginalZones(eachMap, locations)
      }

      if (this.config.maps[eachMap].enabled === true)
      {
        this.setBosses(eachMap, locations)
        this.sanatizeMap(eachMap, locations)
      }

      if (this.config.raiders.boostRaiders.enabled === true && (eachMap === 'Reserve' || eachMap === 'Laboratory'))
      {
        this.boostSubBoss('raiders', eachMap, locations)
      }

      if (this.config.rogues.boostRogues.enabled === true && eachMap === 'Lighthouse')
      {
        this.boostSubBoss('rogues', eachMap, locations)
      }

      if (this.config.raiders.addRaiders.enabled === true)
      {
        this.addSubBoss('raiders', eachMap, locations)
      }

      if (this.config.rogues.addRogues.enabled === true)
      {
        this.addSubBoss('rogues', eachMap, locations)
      }

      if (this.config.bloodhounds.addBloodhounds.enabled === true)
      {
        this.addSubBoss('bloodhounds', eachMap, locations)
      }
      
      if (this.config.crazedScavs.addCrazedScavs.enabled === true)
      {
        this.addSubBoss('crazedScavs', eachMap, locations)
      }

      if(this.hordeConfig.hordesEnabled === true && this.hordeConfig.maps[eachMap] && this.hordeConfig.maps[eachMap].enabled === true)
      {
        this.setBossHordes(eachMap, locations)
      }

      if(this.config.shuffleBossOrder === true)
      {
        this.shuffleArray(this.thisMap)
      }

      // Définir BossLocationSpawn[] de la carte et vider thisMap[]
      locations[this.mapDictionary[eachMap]].base.BossLocationSpawn = [...locations[this.mapDictionary[eachMap]].base.BossLocationSpawn, ...this.thisMap]
      this.thisMap = []
      
      if (this.config.debug === true)
      {
        this.logger.log(`\n${eachMap} \n${JSON.stringify(locations[this.mapDictionary[eachMap]].base.BossLocationSpawn, null, 1)}`, 'yellow', 'black')
      }
    }
  }

  /**
   * Si randomizeBossZonesEachRaid est activé, randomise la zone d'apparition de chaque boss à chaque raid avec setBossZones()
   * @param container Conteneur
   */
  public preSptLoad(container: DependencyContainer): void
  {
    this.container = container
    this.logger = this.container.resolve<ILogger>("WinstonLogger")
    
    // Vérification de compatibilité avec d'autres mods
    const preSptModLoader = this.container.resolve<PreSptModLoader>("PreSptModLoader")
    const loadedMods = preSptModLoader.getImportedModsNames()
    
    // Check for incompatible mods like SWAG
    if (loadedMods.includes("SWAG")) {
      this.logger.error("[AllTheBoss] INCOMPATIBLE MOD DETECTED: SWAG. This may cause conflicts with boss spawns.")
    }
    
    if (loadedMods.includes("PreyToLive-BetterSpawnsPlus")) {
      this.logger.warning("[AllTheBoss] SEMI-COMPATIBLE MOD DETECTED: Better Spawns Plus. Ensure BSP isn't configured to override boss spawn chances.")
    }
    
    const staticRouterModService = this.container.resolve<StaticRouterModService>("StaticRouterModService")
    const dynamicRouterModService = this.container.resolve<DynamicRouterModService>("DynamicRouterModService")

    // Expose config for in-game UI
    staticRouterModService.registerStaticRouter(
      "AllTBoss_GetConfig",
      [
        {
          url: "/AllTBoss/GetConfig",
          action: async () => {
            try {
              this.logger.info(`[AllTheBoss] GetConfig called`)
              // Always read latest file from disk in case it was edited externally
              const cfgPath = path.resolve(__dirname, "../config/config.json")
              this.logger.info(`[AllTheBoss] Reading config from: ${cfgPath}`)
              const raw = fs.readFileSync(cfgPath, "utf-8")
              this.logger.info(`[AllTheBoss] Read ${raw.length} bytes from config.json`)
              const parsed = JSON.parse(raw)
              this.logger.info(`[AllTheBoss] GetConfig OK (keys: ${Object.keys(parsed).length})`)
              return JSON.stringify(parsed)
            } catch (e) {
              this.logger.error(`[AllTheBoss] Failed to read config.json: ${String(e)}`)
              return JSON.stringify({ error: "FailedToReadConfig" })
            }
          }
        }
      ],
      "GetConfig"
    )

    // Commit endpoint to finalize previously uploaded chunks without sending data
    staticRouterModService.registerStaticRouter(
      "AllTBoss_CommitChunks",
      [
        {
          url: "/AllTBoss/CommitChunks",
          action: async (url: string) => {
            try {
              const URLCtor = require('url').URL
              const u = new URLCtor(`https://dummy${url}`)
              const id = u.searchParams.get('id')
              if (!id) {
                return JSON.stringify({ error: "InvalidParams" })
              }
              const pending = (this as any)._pendingUploads as Record<string, string[]>
              const meta = (this as any)._pendingMeta as Record<string, { n: number }>
              if (!pending[id] || !meta[id]) {
                return JSON.stringify({ error: "NoPending" })
              }
              const n = meta[id].n
              const received = pending[id].filter(x => typeof x === 'string').length
              if (received !== n) {
                return JSON.stringify({ error: "Incomplete", received, n })
              }
              const joined = pending[id].join('')
              delete pending[id]
              delete meta[id]
              try {
                const obj = JSON.parse(joined)
                const cfgPath = path.resolve(__dirname, "../config/config.json")
                const formatted = JSON.stringify(obj, null, 2)
                this.logger.info(`[AllTheBoss] Writing config (COMMIT) to: ${cfgPath} (${formatted.length} bytes)`)
                fs.writeFileSync(cfgPath, formatted, { encoding: 'utf-8' })
                this.config = obj
                this.logger.info(`[AllTheBoss] CommitChunks OK, in-memory config reloaded`)
                return JSON.stringify({ resp: "OK" })
              } catch (e) {
                this.logger.error(`[AllTheBoss] CommitChunks failed: ${String(e)}`)
                return JSON.stringify({ error: "CommitFailed" })
              }
            } catch (e) {
              this.logger.error(`[AllTheBoss] CommitChunks error: ${String(e)}`)
              return JSON.stringify({ error: "CommitError" })
            }
          }
        }
      ],
      "GetConfig"
    )

    // Fallback GET endpoint to set config via query string to avoid body decompression issues
    staticRouterModService.registerStaticRouter(
      "AllTBoss_SetConfigGET",
      [
        {
          url: "/AllTBoss/SetConfigGET",
          action: async (url: string) => {
            try {
              this.logger.info(`[AllTheBoss] SetConfigGET called: ${url}`)
              const URLCtor = require('url').URL
              const u = new URLCtor(`https://dummy${url}`)
              const cfgParam = u.searchParams.get('config')
              if (!cfgParam) {
                this.logger.warning(`[AllTheBoss] SetConfigGET missing 'config' param`)
                return JSON.stringify({ error: "InvalidPayload" })
              }
              let obj: any
              try {
                obj = JSON.parse(decodeURIComponent(cfgParam))
              } catch (e) {
                this.logger.error(`[AllTheBoss] SetConfigGET parse error: ${String(e)}`)
                return JSON.stringify({ error: "InvalidJson" })
              }
              const cfgPath = path.resolve(__dirname, "../config/config.json")
              const formatted = JSON.stringify(obj, null, 2)
              this.logger.info(`[AllTheBoss] Writing config (GET) to: ${cfgPath} (${formatted.length} bytes)`)
              fs.writeFileSync(cfgPath, formatted, { encoding: 'utf-8' })
              this.config = obj
              this.logger.info(`[AllTheBoss] SetConfigGET OK, in-memory config reloaded`)
              return JSON.stringify({ resp: "OK" })
            } catch (e) {
              this.logger.error(`[AllTheBoss] SetConfigGET failed: ${String(e)}`)
              return JSON.stringify({ error: "FailedToWriteConfig" })
            }
          }
        }
      ],
      "GetConfig"
    )

    // Chunked GET endpoint to upload large configs without POST body/decompression
    ;(this as any)._pendingUploads = (this as any)._pendingUploads || {}
    ;(this as any)._pendingMeta = (this as any)._pendingMeta || {}
    staticRouterModService.registerStaticRouter(
      "AllTBoss_SetConfigChunk",
      [
        {
          url: "/AllTBoss/SetConfigChunk",
          action: async (url: string) => {
            try {
              const URLCtor = require('url').URL
              const u = new URLCtor(`https://dummy${url}`)
              const id = u.searchParams.get('id')
              const iStr = u.searchParams.get('i')
              const nStr = u.searchParams.get('n')
              const dataParam = u.searchParams.get('data')
              if (!id || !iStr || !nStr || dataParam === null) {
                this.logger.warning(`[AllTheBoss] SetConfigChunk missing params`)
                return JSON.stringify({ error: "InvalidParams" })
              }
              const i = parseInt(iStr, 10)
              const n = parseInt(nStr, 10)
              if (Number.isNaN(i) || Number.isNaN(n) || i < 0 || n <= 0 || i >= n) {
                this.logger.warning(`[AllTheBoss] SetConfigChunk bad indices i=${iStr} n=${nStr}`)
                return JSON.stringify({ error: "BadIndices" })
              }
              const chunk = decodeURIComponent(dataParam)
              const pending = (this as any)._pendingUploads as Record<string, string[]>
              const meta = (this as any)._pendingMeta as Record<string, { n: number }>
              if (!pending[id]) {
                pending[id] = []
                meta[id] = { n }
              } else {
                // If meta exists but n differs, update to the latest provided n (defensive)
                meta[id] = meta[id] || { n }
                meta[id].n = n
              }
              pending[id][i] = chunk
              if (pending[id].filter(x => typeof x === 'string').length === n) {
                const joined = pending[id].join('')
                delete pending[id]
                delete meta[id]
                try {
                  const obj = JSON.parse(joined)
                  const cfgPath = path.resolve(__dirname, "../config/config.json")
                  const formatted = JSON.stringify(obj, null, 2)
                  this.logger.info(`[AllTheBoss] Writing config (CHUNK) to: ${cfgPath} (${formatted.length} bytes)`)
                  fs.writeFileSync(cfgPath, formatted, { encoding: 'utf-8' })
                  this.config = obj
                  this.logger.info(`[AllTheBoss] SetConfigChunk OK, in-memory config reloaded`)
                  return JSON.stringify({ resp: "OK" })
                } catch (e) {
                  this.logger.error(`[AllTheBoss] SetConfigChunk commit failed: ${String(e)}`)
                  return JSON.stringify({ error: "CommitFailed" })
                }
              }
              return JSON.stringify({ resp: "ChunkAccepted", i, n })
            } catch (e) {
              this.logger.error(`[AllTheBoss] SetConfigChunk failed: ${String(e)}`)
              return JSON.stringify({ error: "ChunkError" })
            }
          }
        }
      ],
      "GetConfig"
    )

    // Reload config from disk and restart the server process
    staticRouterModService.registerStaticRouter(
      "AllTBoss_ReloadConfigAndRestart",
      [
        {
          url: "/AllTBoss/ReloadConfigAndRestart",
          action: async () => {
            try {
              const cfgPath = path.resolve(__dirname, "../config/config.json")
              const raw = fs.readFileSync(cfgPath, 'utf-8')
              const obj = JSON.parse(raw)
              this.config = obj
              this.logger.info(`[AllTheBoss] ReloadConfigAndRestart: config reloaded from disk (${raw.length} bytes)`)
              // Return OK before exiting to let client display a message
              setTimeout(() => {
                this.logger.warning(`[AllTheBoss] Restarting server process now (requested by UI)`)
                // Exit process; relaunch depends on how server was started
                // eslint-disable-next-line no-process-exit
                ;(process as any).exit(0)
              }, 250)
              return JSON.stringify({ resp: "OK", restarting: true })
            } catch (e) {
              this.logger.error(`[AllTheBoss] ReloadConfigAndRestart failed: ${String(e)}`)
              return JSON.stringify({ error: "ReloadFailed" })
            }
          }
        }
      ],
      "GetConfig"
    )

    // NOTE: Deprecated POST-based config saving has been removed to avoid
    // server body decompression issues and accidental prefix matches with
    // GET chunk upload routes. Use only:
    //  - /AllTBoss/SetConfigGET?config=...
    //  - /AllTBoss/SetConfigChunk?id=...&i=...&n=...&data=...

    if(this.config.randomizeBossZonesEachRaid === true)
    {
      staticRouterModService.registerStaticRouter(
        "setBossZones",
        [
          {
            url: "/raid/profile/save",
            action: (url: string, info: any, sessionId: string, output: string) => 
            {
              this.setBossZones()
              return output
            }
          }
        ], "spt"
      )
    }
  }

  /**
   * Randomise la zone d'apparition de chaque boss
   */
  private setBossZones(): void
  {
    const locations = this.container.resolve<DatabaseServer>('DatabaseServer').getTables().locations

    if(this.config.keepOriginalBossZones === true)
    {
      for(let eachMap in this.config.maps)
      {
        if (!this.mapDictionary[eachMap] || !locations[this.mapDictionary[eachMap]]) {
          continue; // Skip if map doesn't exist
        }
        this.populateOriginalZones(eachMap, locations)
      }
    }

    for(let eachMap in this.config.maps)
    {
      if (!this.mapDictionary[eachMap] || !locations[this.mapDictionary[eachMap]]) {
        continue; // Skip if map doesn't exist
      }
      
      for(let boss in locations[this.mapDictionary[eachMap]].base.BossLocationSpawn)
      {
        let thisBoss = locations[this.mapDictionary[eachMap]].base.BossLocationSpawn[boss]
        thisBoss.BossZone = this.chooseZone(eachMap, locations)
      }
    }
  }

  /**
   * Parcourt les vagues de boss de chaque carte, si chaque boss n'est pas déjà trouvé
   * Copie ensuite l'objet boss dans bossList, et le nom dans bossNames pour une référence rapide
   * @param locations Le conteneur/locations
   */
  private populateBossList(locations: any): void
  {      
    for (let map in this.config.maps)
    {
      if (!this.mapDictionary[map] || !locations[this.mapDictionary[map]]) {
        continue; // Skip if map doesn't exist
      }

      for (let eachBoss of locations[this.mapDictionary[map]].base.BossLocationSpawn)
      {
        if (!this.bossNames.includes(eachBoss.BossName) &&
          eachBoss.BossName !== 'pmcBot' &&
          eachBoss.BossName !== 'exUsec' &&
          eachBoss.BossName !== 'crazyAssaultEvent' &&
          eachBoss.BossName !== 'arenaFighterEvent')
        {
          this.bossNames.push(eachBoss.BossName)
          this.bossList.push(JSON.parse(JSON.stringify(eachBoss)))
        }
      }
    }

    for (let eachBoss in this.bossList)
    {
      this.bossList[eachBoss].BossZone = ''
      this.bossList[eachBoss].BossChance = 0
    }
  }

  /**
   * Crée une copie du sous-boss ciblé
   * @param target raider, rogue, bloodhound, crazed
   * @param locations Le conteneur/locations
   */
  private cloneSubBoss(target: string, locations: any): void
  {
    let loc = target === 'raider' ? 'rezervbase' : 
              target === 'bloodhound' ? 'woods' : 
              'lighthouse'
              
    let targetName = target === 'raider' ? 'pmcBot' :
                     target === 'rogue' ? 'exUsec' :
                     target === 'crazed' ? 'crazyAssaultEvent' :
                     'arenaFighterEvent'

    // Vérifier si la location existe
    if (!locations[loc]) {
      this.logger.error(`[AllTheBoss] Location not found for cloneSubBoss: ${loc}`)
      return;
    }

    for (let eachBoss in locations[loc].base.BossLocationSpawn)
    {
      if (locations[loc].base.BossLocationSpawn[eachBoss].BossName === targetName)
      {
        this[target] = JSON.parse(JSON.stringify(locations[loc].base.BossLocationSpawn[eachBoss]))
        break
      }
    }
    
    // Si on n'a pas trouvé le boss cible, créer une structure par défaut
    if (!this[target]) {
      this.logger.warning(`[AllTheBoss] Boss ${targetName} non trouvé dans ${loc}, création d'une structure par défaut`)
      this[target] = {
        "BossName": targetName,
        "BossChance": 0,
        "BossZone": "",
        "BossPlayer": false,
        "BossDifficult": "normal",
        "BossEscortType": "followerDefault",
        "BossEscortDifficult": "normal",
        "BossEscortAmount": "0",
        "Time": -1,
        "TriggerId": "",
        "TriggerName": "",
        "Supports": null,
        "RandomTimeSpawn": false
      };
    }
    
    this[target].BossChance = 0
    this[target].BossZone = ''
    this[target].Time = 0
    this[target].BossEscortAmount = 0
  }

  /**
   * Remplit zoneList avec les openZones de la carte
   * @param map La carte dont extraire les zones
   * @param locations Le conteneur/locations
   */
  private populateZoneList(map: string, locations: any): void
  {
    if (!this.mapDictionary[map] || !locations[this.mapDictionary[map]]) {
      this.logger.error(`[AllTheBoss] Cannot populate zone list for map: ${map}`)
      this.zoneList = [];
      return;
    }
    
    this.zoneList = locations[this.mapDictionary[map]].base.OpenZones.split(',')
    this.zoneList = this.zoneList.filter(zone => !zone.match(this.sniperFinder))
  }

  /**
   * Remplit originalZones avec les zones d'apparition originales des boss
   * @param map La carte dont extraire les zones
   * @param locations Le conteneur/locations
   */
  private populateOriginalZones(map: string, locations: any): void
  {
    if (!this.mapDictionary[map] || !locations[this.mapDictionary[map]]) {
      this.logger.error(`[AllTheBoss] Cannot populate original zones for map: ${map}`)
      this.originalZones[map] = [];
      return;
    }
    
    let bossLocations = locations[this.mapDictionary[map]].base.BossLocationSpawn
    bossLocations = bossLocations.filter(boss => this.bossNames.includes(boss.BossName) && boss.BossName !== 'sectantPriest')
    let bossZones = bossLocations.map(boss => boss.BossZone.split(',')).flat()
    this.originalZones[map] = [...new Set(bossZones)]
  }

  /**
   * @param min Minimum
   * @param max Maximum
   * @returns Entier aléatoire entre min et max
   */
  private getRandomInt(min: number, max: number): number
  {
    return Math.floor(Math.random() * (max - min) + min)
  }

  /**
   * Sélectionne une zone aléatoire depuis zoneList
   * @param map Carte
   * @param locations Le conteneur/locations
   * @returns Zone aléatoire
   */
  private chooseZone(map: string, locations: any): string
  {
    if (!this.mapDictionary[map]) {
      this.logger.error(`[AllTheBoss] Cannot choose zone for unknown map: ${map}`)
      return "BotZone";
    }
    
    if(map === 'FactoryDay' || map === 'FactoryNight')
    {
      return 'BotZone'
    }

    if(this.config.keepOriginalBossZones === true && map !== 'Laboratory')
    {
      if (!this.originalZones[map] || this.originalZones[map].length === 0) {
        this.logger.warning(`[AllTheBoss] No original boss zones found for ${map}, using default zone`)
        return "BotZone";
      }
      return this.originalZones[map].join(',')
    }

    if (this.zoneList.length < 1)
    {
      this.populateZoneList(map, locations)
      if (this.zoneList.length < 1) {
        this.logger.warning(`[AllTheBoss] No zones found for ${map}, using default zone`)
        return "BotZone";
      }
    }
    
    let rand = this.getRandomInt(0, this.zoneList.length)
    let thisZone = this.zoneList[rand]
    this.zoneList.splice(rand, 1)

    return `${thisZone}`
  }

  /**
   * Trouve le boss spécifié dans bossList et pousse une copie vers thisMap avec la probabilité et la zone définies
   * @param name Nom du boss
   * @param chance Probabilité d'apparition
   * @param map Carte
   * @param locations Le conteneur/locations 
   */
  private getBoss(name: string, chance: number, map: string, locations: any): void
  {
    for (let eachBoss of this.bossList)
    {
      if (eachBoss.BossName === name)
      {
        let thisBoss = eachBoss
        thisBoss.BossChance = chance
        thisBoss.BossZone = this.chooseZone(map, locations)
        this.thisMap.push(JSON.parse(JSON.stringify(thisBoss)))
      }
    }
  }

  /**
   * Parcourt les boss potentiels de la carte et définit ceux devant apparaître via getBoss()
   * @param map Carte
   * @param locations Le conteneur/locations
   */
  private setBosses(map: string, locations: any): void
  {
    if (!this.config.maps[map] || !this.config.maps[map].bossList) {
      this.logger.error(`[AllTheBoss] Cannot set bosses for map ${map}, missing configuration`)
      return;
    }
    
    for (let eachBoss in this.config.maps[map].bossList)
    {
      let thisBoss = this.config.maps[map].bossList[eachBoss]
      let name = this.bossDictionary[eachBoss]

      if (!name) {
        this.logger.warning(`[AllTheBoss] Nom de boss inconnu dans la configuration : ${eachBoss}`)
        continue;
      }

      for (let i = 0; i < thisBoss.amount; i++)
      {
        this.getBoss(name, thisBoss.chance, map, locations)
      }
    }
  }

  /**
   * Supprime les boss indésirables de bossSpawns[] original de la carte
   * @param map Carte
   * @param locations Le conteneur/locations
   */
  private sanatizeMap(map: string, locations: any): void
  {
    if (!this.mapDictionary[map] || !locations[this.mapDictionary[map]]) {
      this.logger.error(`[AllTheBoss] Cannot sanitize map: ${map}`)
      return;
    }
    
    for (let i = Object.keys(locations[this.mapDictionary[map]].base.BossLocationSpawn).length - 1; i >= 0; i--)
    {
      let thisBoss = locations[this.mapDictionary[map]].base.BossLocationSpawn[i]

      if (this.bossNames.includes(thisBoss.BossName) ||
        this.config.raiders.removeRaiders === true && thisBoss.BossName === 'pmcBot' ||
        this.config.rogues.removeRogues === true && thisBoss.BossName === 'exUsec')
      {
        locations[this.mapDictionary[map]].base.BossLocationSpawn.splice(i, 1)
      }
    }
  }

  /**
   * Définit la probabilité, le temps et le nombre d'escortes pour raiders/rogues dans bossSpawns[] original de la carte
   * @param target 'raiders' / 'rogues' 
   * @param map Carte
   * @param locations Le conteneur/locations
   */
  private boostSubBoss(target: string, map: string, locations: any): void
  {
    if (!this.mapDictionary[map] || !locations[this.mapDictionary[map]]) {
      this.logger.error(`[AllTheBoss] Cannot boost sub-boss for map: ${map}`)
      return;
    }
    
    let targetType = target === 'raiders' ? 'boostRaiders' : 'boostRogues'
    let targetName = target === 'raiders' ? 'pmcBot' : 'exUsec'
    
    for (let eachBot in locations[this.mapDictionary[map]].base.BossLocationSpawn)
    {
      let thisBot = locations[this.mapDictionary[map]].base.BossLocationSpawn[eachBot]
      
      if (thisBot.BossName === targetName) {
        thisBot.BossChance = this.config[target][targetType].chance
        thisBot.Time = this.config[target][targetType].time
        thisBot.BossEscortAmount = this.config[target][targetType].escortAmount
      }
    }
  }

  /**
   * Ajoute des groupes de sous-boss supplémentaires à la carte.
   * @param target raiders, rogues, bloodhounds, crazedScavs 
   * @param map Carte
   * @param locations Le conteneur/locations
   */
  private addSubBoss(target: string, map: string, locations: any): void
  {
    if (!this.mapDictionary[map]) {
      this.logger.error(`[AllTheBoss] Cannot add sub-boss for unknown map: ${map}`)
      return;
    }
    
    let targetType = target === 'raiders' ? 'addRaiders' : 
                      target === `rogues` ? 'addRogues' : 
                      target === `crazedScavs` ? 'addCrazedScavs' : 
                      'addBloodhounds'

    if (!this.config[target] || !this.config[target][targetType] || !this.config[target][targetType].maps[map]) {
      this.logger.warning(`[AllTheBoss] Missing configuration for sub-boss ${target} on map ${map}`)
      return;
    }

    let getTarget = target === 'raiders' ? this.raider : 
                    target === 'rogues' ? this.rogue : 
                    target === 'crazedScavs' ? this.crazed : 
                    this.bloodhound

    if (!getTarget) {
      this.logger.error(`[AllTheBoss] Sub-boss model not found: ${target}`)
      return;
    }

    let newSubBoss = JSON.parse(JSON.stringify(getTarget))
    newSubBoss.BossChance = this.config[target][targetType].maps[map].chance
    newSubBoss.Time = this.config[target][targetType].maps[map].time
    newSubBoss.BossEscortAmount = this.config[target][targetType].maps[map].escortAmount

    for (let i = 0; i < this.config[target][targetType].maps[map].amount; i++)
    {
      newSubBoss.BossZone = this.chooseZone(map, locations)
      this.thisMap.push(JSON.parse(JSON.stringify(newSubBoss)))
    }
  }

  /**
   * Ajoute toute horde de boss demandée dans hordeConfig
   * @param map Carte
   * @param locations Le conteneur/locations
   */
  private setBossHordes(map: string, locations: any): void
  {
    if (!this.hordeConfig.maps[map]) {
      this.logger.warning(`[AllTheBoss] No horde configuration found for map: ${map}`)
      return;
    }
    
    if(this.hordeConfig.maps[map].addRandomHorde && this.hordeConfig.maps[map].addRandomHorde.enabled === true)
    {
      let thisHorde = this.hordeConfig.maps[map].addRandomHorde
      for(let i = 0; i < thisHorde.numberToGenerate; i++)
      {
        this.addRandomHorde(thisHorde.minimumSupports, thisHorde.maximumSupports, map, locations)
      }            
    }
    
    if (this.hordeConfig.maps[map].bossList) {
      for(let eachBoss in this.hordeConfig.maps[map].bossList)
      {
        let thisBoss = this.hordeConfig.maps[map].bossList[eachBoss]
        
        if (!this.bossDictionary[eachBoss]) {
          this.logger.warning(`[AllTheBoss] Unknown boss name in horde configuration: ${eachBoss}`)
          continue;
        }
        
        for(let i = 0; i < thisBoss.amount; i++)
        {
          this.addBossHorde(this.bossDictionary[eachBoss], map, thisBoss.chance, thisBoss.escorts, thisBoss.escortAmount, locations)
        }
      }
    }
  }

  /**
   * Ajoute une horde de boss à thisMap
   * @param target Boss à utiliser comme chef
   * @param map Carte
   * @param chance Probabilité d'apparition
   * @param escorts Chaîne séparée par des virgules avec les noms des boss qui escortent le chef
   * @param escortAmounts Chaîne séparée par des virgules avec la quantité de chaque escorte
   * @param locations Le conteneur/locations
   */
  private addBossHorde(target: string, map: string, chance: number, escorts: string, escortAmounts: string, locations: any): void
  {
    let myEscorts = escorts.split(',')
    let myAmounts = escortAmounts.split(',')
    let thisBoss = JSON.parse(JSON.stringify(this.bossList.find(e => e.BossName === target)))
    
    if (!thisBoss) {
      this.logger.error(`[AllTheBoss] Boss not found for horde: ${target}`)
      return;
    }
    
    thisBoss.BossChance = chance
    thisBoss.BossZone = this.chooseZone(map, locations)
    
    myEscorts.forEach((e, i) => 
    {
      if(!thisBoss.Supports) thisBoss.Supports = []
      
      if (!this.bossDictionary[e]) {
        this.logger.warning(`[AllTheBoss] Unknown boss name in horde: ${e}`)
        return;
      }
      
      thisBoss.Supports.push(
      {
        "BossEscortType": this.bossDictionary[e],
        "BossEscortDifficult": [
          "normal"
        ],
        "BossEscortAmount": myAmounts[i]
      })
    })
    
    this.thisMap.push(JSON.parse(JSON.stringify(thisBoss)))
  }

  /**
   * Ajoute une horde de boss aléatoire en utilisant addBossHorde()
   * @param minimumSupports Nombre minimum de soutiens
   * @param maximumSupports Nombre maximum de soutiens
   * @param map Carte
   * @param locations Le conteneur/locations
   */
  private addRandomHorde(minimumSupports: number, maximumSupports: number, map: string, locations: any): void
  {
    let options = [
      'Knight',
      'Gluhar',
      'Shturman',
      'Sanitar',
      'Reshala',
      'Killa',
      'Tagilla',
      'Kaban',
      'Zryachiy',
      'Kolontay'
    ]
    
    // Vérifier si chaque boss est valide et existe dans le dictionnaire
    options = options.filter(boss => this.bossDictionary[boss] && this.bossList.some(b => b.BossName === this.bossDictionary[boss]))
    
    if (options.length === 0) {
      this.logger.error("[AllTheBoss] No valid bosses found for random horde")
      return;
    }
    
    let bigBossindex = this.getRandomInt(0, options.length)
    if (bigBossindex >= options.length) bigBossindex = options.length - 1;
    
    let bigBoss = this.bossDictionary[options[bigBossindex]]
    options.splice(bigBossindex, 1)
  
    let tally = 0
    let supports: string[] = []
    let supportAmmounts: number[] = []
    let done = false

    while (done === false && options.length > 0) 
    {
      let rand = this.getRandomInt(1, maximumSupports - tally)
      tally += rand
      
      let supportIndex = this.getRandomInt(0, options.length)
      if (supportIndex >= options.length) supportIndex = options.length - 1;
      
      supports.push(options[supportIndex])
      options.splice(supportIndex, 1)      
      supportAmmounts.push(rand)
      
      if(tally > minimumSupports && Math.round(Math.random()) === 1 || tally >= maximumSupports || options.length < 1) {
        done = true
      }
    }
    
    if (supports.length > 0) {
      this.addBossHorde(bigBoss, map, 100, supports.join(','), supportAmmounts.join(','), locations)
    } else {
      this.logger.warning("[AllTheBoss] Could not create random horde with sufficient supports")
    }
  }

  /**
   * Mélange les éléments d'un tableau dans un ordre aléatoire
   * @param array Tableau
   */
  private shuffleArray(array: any): void
  {
    for (var i = array.length - 1; i > 0; i--) 
    {
      var j = this.getRandomInt(0, i + 1)
      var temp = array[i]
      array[i] = array[j]
      array[j] = temp
    }
  }
}

module.exports = {mod: new AllTheBoss()}