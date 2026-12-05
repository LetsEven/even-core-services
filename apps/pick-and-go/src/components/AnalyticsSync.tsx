"use client";

import { useEffect, useRef } from "react";
import { identifyDiner, resetAnalytics, setGuest, setRestaurantGroup } from "@even/analytics";
import { useAuth } from "@/context/AuthContext";
import { useGuest } from "@/context/GuestContext";
import { useRestaurant } from "@/context/RestaurantContext";
import { useBranch } from "@/context/BranchContext";

export default function AnalyticsSync() {
  const { user, profile } = useAuth();
  const { guestId } = useGuest();
  const { restaurant } = useRestaurant();
  const { selectedBranchNumber } = useBranch();
  const hadUser = useRef(false);

  useEffect(() => {
    if (user) {
      identifyDiner({ id: user.id, accountType: user.accountType, firstName: profile?.firstName, guestId });
      hadUser.current = true;
    } else if (hadUser.current) {
      resetAnalytics();
      hadUser.current = false;
    }
  }, [user, profile?.firstName, guestId]);

  useEffect(() => {
    setGuest(guestId);
  }, [guestId]);

  useEffect(() => {
    if (restaurant) setRestaurantGroup(restaurant, selectedBranchNumber);
  }, [restaurant, selectedBranchNumber]);

  return null;
}
