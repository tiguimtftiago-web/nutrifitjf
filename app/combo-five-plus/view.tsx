"use client";
import { useEffect } from "react";
import { commerce } from "../storeEvents";
export default function FiveView() {
  useEffect(() => { commerce("view_item", [{ name: "Combo Five Plus", line: "Combos" }]) }, []);
  return null;
}
