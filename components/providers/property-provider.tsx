'use client';

import { useAuth } from '@/components/providers/auth-provider';
import { gql, TypedDocumentNode } from '@apollo/client';
import { useApolloClient } from '@apollo/client/react';
import React, { createContext, useContext, useEffect, useState } from 'react';

interface Property {
  id: string;
  name: string;
  address: string;
  timezone: string;
  tenantId: string;
  taxPercentage: number | null;
  logoUrl: string | null;
  phone: string | null;
  email: string | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  settings: string | null;
  photos: string[];
  createdAt: string | null;
  updatedAt: string | null;
}

interface GetPropertiesData {
  properties: Property[];
}

const GET_PROPERTIES: TypedDocumentNode<GetPropertiesData> = gql`
  query GetProperties {
    properties {
      id
      name
      address
      timezone
      tenantId
      taxPercentage
      logoUrl
      phone
      email
      checkInTime
      checkOutTime
      settings
      photos
      createdAt
      updatedAt
    }
  }
`;

interface PropertyContextType {
  currentProperty: Property | null;
  properties: Property[];
  setProperty: (id: string) => void;
  refetchProperties: () => Promise<void>;
  loading: boolean;
}

const PropertyContext = createContext<PropertyContextType | undefined>(undefined);

export function PropertyProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const client = useApolloClient();
  const [currentProperty, setCurrentProperty] = useState<Property | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProperties = async () => {
    if (!user?.tenantId) {
      setProperties([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data } = await client.query({
        query: GET_PROPERTIES,
        fetchPolicy: 'network-only',
      });

      if (data && data.properties) {
        const formattedData = data.properties.map((p: any) => {
          let parsedSettings = null;
          if (p.settings) {
            try {
              parsedSettings = typeof p.settings === 'string' ? JSON.parse(p.settings) : p.settings;
            } catch (_) {
              parsedSettings = p.settings;
            }
          }
          return {
            ...p,
            settings: parsedSettings,
          };
        });

        setProperties(formattedData);

        // Restore selected property or default to first
        const savedId = typeof window !== 'undefined' ? localStorage.getItem('pms_property_id') : null;
        const property = formattedData.find((p: any) => p.id === savedId) || formattedData[0];

        if (property) {
          setCurrentProperty(property);
          if (typeof window !== 'undefined') {
            localStorage.setItem('pms_property_id', property.id);
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch properties via GraphQL:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, [user, client]);

  const setProperty = (id: string) => {
    const property = properties.find(p => p.id === id);
    if (property) {
      setCurrentProperty(property);
      if (typeof window !== 'undefined') {
        localStorage.setItem('pms_property_id', property.id);
      }
    }
  };

  return (
    <PropertyContext.Provider value={{ currentProperty, properties, setProperty, refetchProperties: fetchProperties, loading }}>
      {children}
    </PropertyContext.Provider>
  );
}

export const useProperty = () => {
  const context = useContext(PropertyContext);
  if (context === undefined) {
    throw new Error('useProperty must be used within a PropertyProvider');
  }
  return context;
};
