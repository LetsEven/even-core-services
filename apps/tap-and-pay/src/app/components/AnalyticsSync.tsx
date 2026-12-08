"use client";

import { useEffect, useRef } from "react";
import { identifyDiner, resetAnalytics, setGuest, setRestaurantGroup } from "@even/analytics";
import { useAuth } from "@/app/context/AuthContext";
import { useGuest } from "@/app/context/GuestContext";
import { useRestaurant } from "@/app/context/RestaurantContext";

export default function AnalyticsSync() {
  const { user, profile } = useAuth();
  const { guestId } = useGuest();
  const { restaurant, branch } = useRestaurant();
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
    if (restaurant) setRestaurantGroup(restaurant, branch?.branch_number);
  }, [restaurant, branch?.branch_number]);

  return null;
}
