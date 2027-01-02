import React from "react";
import { Heart, ShoppingBag, X } from "lucide-react";
import { Photo } from "./Photo.jsx";
import { PageLink } from "./PageLink.jsx";
import { isReadyMade } from "../../server/utils/readyMade.js";
import { PAGES, itemPath } from "../utils/pages.js";

/** Everything she has loved. Things the shop removed stay here, marked out of stock. */
export const WishlistPage = ({ wishlist, onOpen, onAddToCart, onRemove, onGo }) => {
  const addToBag = (wish) => onAddToCart(wish.type === "jewellery" ? { ...wish, quantity: 1 } : {
    ...wish, selectedShape: wish.shape, selectedLength: wish.defaultLength, selectedSize: wish.defaultSize || "M", quantity: 1
  });

  return (
    <section className="wishlist-page">
      <div className="container-custom">
        <header>
          <h1>My wishlist</h1>
          <p>{wishlist.length ? `${wishlist.length} saved on this device` : "Nothing saved yet"}</p>
        </header>

        {wishlist.length === 0 && (
          <div className="wishlist-empty">
            <span><Heart /></span>
            <p>Tap the heart on anything you love and it will wait for you here.</p>
            <PageLink to={PAGES.shop.path} onGo={() => onGo("shop")} className="glam-btn">See nail sets</PageLink>
            <PageLink to={PAGES.jewellery.path} onGo={() => onGo("jewellery")} className="glam-btn is-light">See jewellery</PageLink>
          </div>
        )}

        <ul>
          {wishlist.map((wish) => {
            const name = wish.name || "Something you saved";
            const open = () => onOpen(wish);
            return (
              <li key={`${wish.type} ${wish.id}`} className={wish.soldOut ? "is-sold-out" : ""}>
                <div className="wish-photo" onClick={wish.soldOut ? undefined : open}>
                  {wish.image ? <Photo src={wish.image} alt="" loading="lazy" /> : <Heart aria-hidden="true" />}
                  {wish.soldOut && <span className="sold-out-tag">{wish.soldOut}</span>}
                  <button type="button" aria-label={`Remove ${name} from wishlist`} onClick={(e) => { e.stopPropagation(); onRemove(wish); }}><X /></button>
                </div>
                <div className="wish-words">
                  {!wish.soldOut && wish.type === "nails" && isReadyMade(wish) && <span className="ready-tag">Pre-made nail set</span>}
                  <h2>{wish.soldOut || !wish.name ? name : <PageLink to={itemPath(wish.type === "jewellery" ? "jewellery" : "shop", wish)} onGo={open}>{name}</PageLink>}</h2>
                  {wish.price > 0 && <p>₹{wish.price}</p>}
                  {wish.soldOut ? <small>You can't order this right now. We'll keep it here for you.</small> : wish.name && (
                    <>
                      <button type="button" className="glam-btn" onClick={() => addToBag(wish)}><ShoppingBag />Add to bag</button>
                      <button type="button" className="product-more" onClick={open}>View details</button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};
