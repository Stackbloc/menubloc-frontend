import React from "react";
import OwnerLayout from "./OwnerLayout.jsx";
import PhotoBotWorkspace from "../../components/photoBot/PhotoBotWorkspace.jsx";
import {
  applyPhotoBotHelper,
  applyPhotoBotImport,
  applyPhotoBotUpload,
  previewPhotoBotHelper,
  previewPhotoBotImport,
  previewPhotoBotUpload,
  searchMenuConsoleRestaurants,
} from "../../lib/ownerApi.js";
import { useOwner } from "../../context/OwnerContext.jsx";
import { useActiveRestaurant } from "./OwnerRestaurantContextHeader.jsx";
import { beginRestaurantWork, setActiveRestaurant, setScreenRestaurant, setUnsavedChanges } from "../../lib/ownerRestaurantContext.js";

/**
 * Owner Photo Bot. The screen itself lives in components/photoBot/PhotoBotWorkspace.jsx
 * (shared with the operator panel's Photo Import); this wrapper supplies the owner
 * endpoints and the owner restaurant context (R-026).
 */

const OWNER_API = {
  preview: previewPhotoBotImport,
  apply: applyPhotoBotImport,
  uploadPreview: previewPhotoBotUpload,
  uploadApply: applyPhotoBotUpload,
  helperPreview: previewPhotoBotHelper,
  helperApply: applyPhotoBotHelper,
};

const MENU_MANAGER_LINK = { to: "/owner/restaurant-manager", label: "Open Menu Manager" };

export default function OwnerPhotoBot() {
  const { owner } = useOwner();
  const restaurantContext = React.useMemo(
    () => ({
      useActive: useActiveRestaurant,
      onPick: (r) => setActiveRestaurant(r, owner?.id),
      setScreen: setScreenRestaurant,
      setUnsaved: setUnsavedChanges,
      beginWork: beginRestaurantWork,
    }),
    [owner?.id]
  );
  return (
    <PhotoBotWorkspace
      api={OWNER_API}
      Shell={OwnerLayout}
      restaurantContext={restaurantContext}
      searchRestaurants={searchMenuConsoleRestaurants}
      helperPath="/owner/photo-bot"
      menuManagerLink={MENU_MANAGER_LINK}
    />
  );
}
