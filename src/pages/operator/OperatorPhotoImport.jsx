import React from "react";
import OperatorLayout from "./OperatorLayout.jsx";
import PhotoBotWorkspace from "../../components/photoBot/PhotoBotWorkspace.jsx";
import { useOperator } from "../../context/OperatorContext.jsx";
import * as api from "../../lib/operatorApi.js";

/**
 * Operator Photo Import: the owner Photo Bot (components/photoBot/PhotoBotWorkspace.jsx)
 * working on the restaurant the operator already selected. No restaurant search and no
 * restaurant switch here: the operator panel's selected restaurant is the one and only
 * target, and the server re-checks the operator's access to it on every call.
 */

const MENU_MANAGER_LINK = { to: "/operator/menulab", label: "Open Menu Lab" };

function noop() {}

// The operator panel's selected restaurant is the persistent restaurant context.
function useSelectedRestaurant() {
  const { selectedRestaurant: r } = useOperator();
  if (!r?.id) return null;
  return { id: r.id, name: r.restaurant_name || r.name || `Restaurant #${r.id}`, city: r.city, state: r.state };
}

const RESTAURANT_CONTEXT = {
  useActive: useSelectedRestaurant,
  onPick: noop,
  setScreen: noop,
  setUnsaved: noop,
  beginWork: () => noop,
};

const PHOTO_API = {
  preview: (id, body) => api.previewPhotoImport(id, body),
  apply: (id, body) => api.applyPhotoImport(id, body),
  uploadPreview: (id, body) => api.previewPhotoImportUpload(id, body),
  uploadApply: (id, files, selections) => api.applyPhotoImportUpload(id, files, selections),
  helperPreview: (id, body) => api.previewPhotoImportHelper(id, body),
  helperApply: (id, body) => api.applyPhotoImportHelper(id, body),
};

export default function OperatorPhotoImport() {
  const { selectedRestaurant, hasBenefit } = useOperator();
  const rid = selectedRestaurant?.id || null;

  if (!rid) {
    return (
      <OperatorLayout title="Photo Import">
        <p>Select a restaurant to import menu-item photos.</p>
      </OperatorLayout>
    );
  }

  if (!hasBenefit("menu_item_photos")) {
    return (
      <OperatorLayout title="Photo Import">
        <p>Menu-item photos are not included in your current plan. Upgrade your subscription to import photos.</p>
      </OperatorLayout>
    );
  }

  return (
    <PhotoBotWorkspace
      key={rid}
      api={PHOTO_API}
      Shell={OperatorLayout}
      restaurantContext={RESTAURANT_CONTEXT}
      helperPath="/operator/photo-import"
      menuManagerLink={MENU_MANAGER_LINK}
    />
  );
}
