import React, { createContext, useContext } from 'react';

export type InterfaceDensity = 'senior' | 'family';

const InterfaceDensityContext = createContext<InterfaceDensity>('senior');

export function InterfaceDensityProvider({
    children,
    density,
}: {
    readonly children: React.ReactNode;
    readonly density: InterfaceDensity;
}) {
    return (
        <InterfaceDensityContext.Provider value={density}>
            {children}
        </InterfaceDensityContext.Provider>
    );
}

export function useInterfaceDensity() {
    return useContext(InterfaceDensityContext);
}
