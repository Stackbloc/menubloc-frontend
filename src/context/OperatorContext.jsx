/**
 * ============================================================
 * Path: menubloc-frontend/src/context/OperatorContext.jsx
 * File: OperatorContext.jsx
 * Date: 2026-03-23
 * Purpose:
 *   Operator session state for the operator portal.
 *   Restores from the backend session cookie on mount and keeps
 *   login / logout / reset flows on one shared API client.
 * ============================================================
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import {
  getOperatorSession,
  loginOperator,
  logoutOperator,
  registerOperator,
} from "../lib/operatorApi.js";
import { pickRestaurant, readStoredRestaurantId, storeRestaurantId } from "../lib/operatorRestaurantSelection.js";

const OperatorContext = createContext(null);

export function OperatorProvider({ children }) {
  const [operator, setOperator] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestaurant, setSelectedRestaurantState] = useState(null);
  const operatorIdRef = useRef(null);

  // One place that changes the selection, so it is always remembered for reloads (R-049).
  const setSelectedRestaurant = useCallback((restaurant) => {
    setSelectedRestaurantState(restaurant);
    storeRestaurantId(operatorIdRef.current, restaurant?.id || null);
  }, []);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((me) => {
    setOperator(me?.operator || null);
    setSubscription(me?.subscription || null);
    setRestaurants(me?.restaurants || []);
    operatorIdRef.current = me?.operator?.id || null;
    setSelectedRestaurantState((current) =>
      pickRestaurant(me?.restaurants, {
        currentId: current?.id,
        storedId: readStoredRestaurantId(operatorIdRef.current),
      })
    );
    return me;
  }, []);

  const clearSession = useCallback(() => {
    setOperator(null);
    setSubscription(null);
    setRestaurants([]);
    setSelectedRestaurantState(null);
    // The remembered restaurant id is kept: a session that expired should return to the same restaurant.
    operatorIdRef.current = null;
  }, []);

  const loadMe = useCallback(async () => {
    try {
      const me = await getOperatorSession();
      return applySession(me);
    } catch (error) {
      if (error?.status === 401) {
        clearSession();
      }
      throw error;
    }
  }, [applySession, clearSession]);

  useEffect(() => {
    loadMe()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [loadMe]);

  const refreshRestaurants = useCallback(async () => {
    try {
      const me = await loadMe();
      return me.restaurants || [];
    } catch {
      return [];
    }
  }, [loadMe]);

  const login = useCallback(async (email, password) => {
    await loginOperator(email, password);
    const me = await loadMe();
    return { operator: me.operator, restaurants: me.restaurants || [] };
  }, [loadMe]);

  const register = useCallback(async (email, password, full_name, consent) => {
    await registerOperator(email, password, full_name, consent);
    const me = await loadMe();
    return { operator: me.operator, restaurants: me.restaurants || [] };
  }, [loadMe]);

  const logout = useCallback(async () => {
    await logoutOperator().catch(() => {});
    clearSession();
  }, [clearSession]);

  const hasBenefit = useCallback((key) => {
    return subscription?.benefits?.[key]?.is_enabled === true;
  }, [subscription]);

  const value = {
    operator,
    subscription,
    restaurants,
    selectedRestaurant,
    setSelectedRestaurant,
    isAuthenticated: !!operator,
    isEmailVerified: operator?.email_verified === true,
    loading,
    login,
    logout,
    register,
    refreshRestaurants,
    refreshSession: loadMe,
    hasBenefit,
  };

  return <OperatorContext.Provider value={value}>{children}</OperatorContext.Provider>;
}

export function useOperator() {
  const ctx = useContext(OperatorContext);
  if (!ctx) throw new Error("useOperator must be used within OperatorProvider");
  return ctx;
}
