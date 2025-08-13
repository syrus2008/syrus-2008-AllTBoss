// Ambient declarations to satisfy TypeScript in editor only.
// Does not change runtime behavior.

// SPT server path aliases (treated as any)
declare module "@spt/*";
declare module "@spt/models/*";
declare module "@spt/servers/*";
declare module "@spt/services/*";
declare module "@spt/loaders/*";

// External DI library used by SPT mods
declare module "tsyringe" {
  export interface DependencyContainer {
    resolve<T = any>(token: string): T;
  }
}

// Node.js globals used in this mod
// Keep them as any to avoid pulling in full @types/node
// (we are not compiling this file with tsc in the mod context)
declare var require: any;
declare var module: any;

// Provide minimal exports for the exact modules used by this mod so that
// `import type { ... } from "..."` resolves cleanly in the editor.

declare module "@spt/models/spt/utils/ILogger" {
  export type ILogger = any;
}

declare module "@spt/models/external/IPostDBLoadMod" {
  export type IPostDBLoadMod = any;
}

declare module "@spt/models/external/IPreSptLoadMod" {
  export type IPreSptLoadMod = any;
}

declare module "@spt/servers/DatabaseServer" {
  export type DatabaseServer = any;
}

declare module "@spt/services/mod/staticRouter/StaticRouterModService" {
  export type StaticRouterModService = any;
}

declare module "@spt/loaders/PreSptModLoader" {
  export type PreSptModLoader = any;
}
