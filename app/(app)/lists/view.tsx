"use client";

import { AddChoreSheet } from "@/components/lists/add-chore-sheet";
import { ChoresPanel } from "@/components/lists/chores-panel";
import { ItemSheet } from "@/components/lists/item-sheet";
import { ListsScreen } from "@/components/lists/lists-screen";
import { ShoppingPanel } from "@/components/lists/shopping-panel";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { useListsScreen, useListsViewModel, type ListsViewData } from "./view-model";

export function ListsView() {
  const data = useListsScreen();
  if (!data) return <ScreenSkeleton title="Lists" segmented rows={5} />;
  return <Lists data={data} />;
}

function Lists({ data }: { data: ListsViewData }) {
  const { tab, onTabChange, shopping, chores, addChore } = useListsViewModel(data);
  const { sheet: itemSheet, ...shoppingPanel } = shopping;
  return (
    <>
      <ListsScreen
        tab={tab}
        onTabChange={onTabChange}
        shopping={<ShoppingPanel {...shoppingPanel} />}
        chores={<ChoresPanel {...chores} />}
      />
      <AddChoreSheet {...addChore} />
      <ItemSheet {...itemSheet} />
    </>
  );
}
