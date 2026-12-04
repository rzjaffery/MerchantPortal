// src/types/styles.d.ts
//
// Lets TypeScript accept CSS file imports (web only). Not used by the mobile
// app's own code; left over from the Expo starter template. Harmless.

declare module '*.css';

declare module '*.module.css' {
    const classes: {
        readonly [key: string]: string;
    };

    export default classes;
}