/**
 * Owner adapter over the shared CK MenuEditor.
 * Preserves prior imports from OwnerMenuCreateWorkspace / OwnerMenuEditorPage.
 */
import React, { useCallback } from "react";
import { setUnsavedChanges } from "../../lib/ownerRestaurantContext.js";
import { EmptyState, OWNER_COLORS, PageCard } from "./OwnerLayout.jsx";
import {
  MenuEditor as SharedMenuEditor,
  StatusChip as SharedStatusChip,
  inputStyle as sharedInputStyle,
} from "../../components/menuEditor/SharedMenuEditor.jsx";
import {
  addMenuConsoleItem,
  updateMenuConsoleItem,
  deleteMenuConsoleItem,
  updateMenuConsoleMenu,
  publishMenuConsoleMenu,
  unpublishMenuConsoleMenu,
  deleteMenuConsoleMenu,
  putMenuConsoleItemModifierGroups,
  getMenuConsoleItemModifierGroups,
  listMenuConsoleModifierGroups,
  putMenuConsoleModifierGroupScope,
  deleteMenuConsoleModifierGroup,
  listMenuConsoleItemPhotos,
  uploadMenuConsoleItemPhoto,
  deleteMenuConsoleItemPhoto,
  getMenuConsoleMenuPhotos,
  setMenuConsoleMenuPhotos,
} from "../../lib/ownerApi.js";

export const inputStyle = sharedInputStyle;
export const StatusChip = SharedStatusChip;

const ownerMenuApi = {
  updateItem: updateMenuConsoleItem,
  deleteItem: deleteMenuConsoleItem,
  addItem: addMenuConsoleItem,
  updateMenu: updateMenuConsoleMenu,
  publishMenu: publishMenuConsoleMenu,
  unpublishMenu: unpublishMenuConsoleMenu,
  deleteMenu: deleteMenuConsoleMenu,
  putModifierGroups: putMenuConsoleItemModifierGroups,
  getModifierGroups: getMenuConsoleItemModifierGroups,
  listMenuModifierGroups: listMenuConsoleModifierGroups,
  putModifierGroupScope: putMenuConsoleModifierGroupScope,
  deleteModifierGroup: deleteMenuConsoleModifierGroup,
  listItemPhotos: listMenuConsoleItemPhotos,
  uploadItemPhoto: uploadMenuConsoleItemPhoto,
  deleteItemPhoto: deleteMenuConsoleItemPhoto,
  getMenuPhotos: getMenuConsoleMenuPhotos,
  setMenuPhotos: setMenuConsoleMenuPhotos,
};

export function MenuEditor(props) {
  const restaurantId = props.restaurantId;
  const onUnsavedChange = useCallback(
    (unsaved) => setUnsavedChanges("menu-editor", restaurantId, unsaved ? "menu items" : ""),
    [restaurantId]
  );
  return (
    <SharedMenuEditor
      {...props}
      onUnsavedChange={onUnsavedChange}
      api={ownerMenuApi}
      colors={OWNER_COLORS}
      PageCard={PageCard}
      EmptyState={EmptyState}
      allowDeleteMenu
    />
  );
}

export default MenuEditor;
