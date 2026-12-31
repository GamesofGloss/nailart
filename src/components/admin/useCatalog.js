import { useCallback, useEffect, useState } from "react";
import { saveStoredProducts } from "../../data/productStore.js";
import {
  clearAllProductsFromDb,
  createJewelleryInDb,
  createProductInDb,
  deleteJewelleryFromDb,
  deleteProductFromDb,
  fetchJewelleryFromDb,
  fetchProductsFromDb,
  seedDemoProductInDb,
  seedJewelleryInDb,
  updateJewelleryInDb,
  updateProductInDb
} from "../../services/api.js";
import { itemId } from "./AdminUi.jsx";

const SOURCES = {
  nails: { create: createProductInDb, update: updateProductInDb, remove: deleteProductFromDb },
  jewellery: { create: createJewelleryInDb, update: updateJewelleryInDb, remove: deleteJewelleryFromDb }
};

/**
 * Everything the shop sells, straight from the database.
 * Every action throws if the database didn't accept it, so the admin never reports a save that didn't happen.
 */
export const useCatalog = () => {
  const [items, setItems] = useState({ nails: [], jewellery: [] });
  const [status, setStatus] = useState("loading"); // 'loading' | 'ready' | 'error'

  const reload = useCallback(async () => {
    const [nails, jewellery] = await Promise.all([fetchProductsFromDb(), fetchJewelleryFromDb()]);
    setItems({ nails, jewellery });
    setStatus("ready");
  }, []);

  const load = useCallback(() => {
    setStatus("loading");
    reload().catch(() => setStatus("error"));
  }, [reload]);

  useEffect(load, [load]);

  // Keep the shop pages in this browser in step
  useEffect(() => {
    if (status === "ready") saveStoredProducts(items.nails);
  }, [items.nails, status]);

  const change = (kind, update) => setItems((prev) => ({ ...prev, [kind]: update(prev[kind]) }));

  return {
    items,
    status,
    load,
    reload,
    async create(kind, data) {
      const saved = await SOURCES[kind].create(data).catch((err) => {
        reload().catch(() => {}); // it may have been saved even though the answer got lost
        throw err;
      });
      change(kind, (list) =>
        [saved, ...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      );
      return saved;
    },
    async update(kind, id, data) {
      const saved = await SOURCES[kind].update(id, data);
      change(kind, (list) => list.map((item) => (itemId(item) === id ? saved : item)));
      return saved;
    },
    async remove(kind, id) {
      await SOURCES[kind].remove(id);
      change(kind, (list) => list.filter((item) => itemId(item) !== id));
    },
    async clearNails() {
      await clearAllProductsFromDb();
      change("nails", () => []);
    },
    async addSampleNail() {
      await seedDemoProductInDb();
      await reload();
    },
    async resetJewellery() {
      await seedJewelleryInDb(true);
      await reload();
    }
  };
};
