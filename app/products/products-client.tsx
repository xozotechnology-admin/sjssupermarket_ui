"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Heart, ShoppingCart, Star } from "lucide-react";
import { catalogApi } from "../features/catalog/catalog-api";
import { productImageUrl, type Product, type ProductFacet } from "../features/catalog/types";
import { addCartItem, readCart } from "../features/cart-store";
import { requireAuth } from "../features/auth-client";
import {
  loadWishlist,
  readWishlistIds,
  toggleWishlist,
} from "../features/wishlist-store";

type Sort = "popular" | "low" | "high" | "newest" | "deals";

type ProductsClientProps = {
  initialProducts: Product[];
  initialSearch: string;
  initialMainCategory: string;
  initialSubCategory: string;
  initialSort: Sort;
  initialCategoryMode: boolean;
  initialCatalogTotal: number;
  initialBrand?: string;
  initialPriceRange: { min: number; max: number };
};

export default function ProductsClient({
  initialProducts,
  initialSearch,
  initialMainCategory,
  initialSubCategory,
  initialSort,
  initialCategoryMode,
  initialCatalogTotal,
  initialBrand,
  initialPriceRange,
}: ProductsClientProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [search, setSearch] = useState(initialSearch);
  const [mainCategory, setMainCategory] = useState(initialMainCategory);
  const [subCategory, setSubCategory] = useState(initialSubCategory);
  const [brands, setBrands] = useState<string[]>(
    initialBrand ? [initialBrand] : [],
  );
  const [brandOptions, setBrandOptions] = useState<string[]>([]);
  const [categoryFacets, setCategoryFacets] = useState<ProductFacet[]>([]);
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [sort, setSort] = useState<Sort>(initialSort);
  const [page, setPage] = useState(1);
  const [categoryMode] = useState(initialCategoryMode);
  const [catalogTotal, setCatalogTotal] = useState(initialCatalogTotal);
  const [catalogError, setCatalogError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [nextApiPage, setNextApiPage] = useState(2);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const filtersInitialized = useRef(false);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [cartProductIds, setCartProductIds] = useState<Set<string>>(new Set());
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const pageSize = 12;

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || !categoryMode || loadingMore || catalogError || products.length >= catalogTotal) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) return;
      setLoadingMore(true);
      void catalogApi.products(search, "", "true", nextApiPage, 24, mainCategory, subCategory, { brands, minimumPrice, maximumPrice, sort })
        .then((result) => {
          setProducts((current) => {
            const known = new Set(current.map((item) => item.id));
            return [...current, ...result.items.filter((item) => !known.has(item.id))];
          });
          setCatalogTotal(result.total);
          setNextApiPage((value) => value + 1);
        })
        .catch((error: unknown) => {
          setCatalogError(error instanceof Error ? error.message : "Could not load more products.");
        })
        .finally(() => setLoadingMore(false));
    }, { rootMargin: "400px 0px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [brands, catalogError, catalogTotal, categoryMode, loadingMore, mainCategory, maximumPrice, minimumPrice, nextApiPage, products.length, search, sort, subCategory]);
  useEffect(() => {
    if (!categoryMode) return;
    if (!filtersInitialized.current) {
      filtersInitialized.current = true;
      return;
    }
    const timer = setTimeout(() => {
      setLoadingMore(true);
      setCatalogError("");
      void catalogApi.products(search, "", "true", 1, 24, mainCategory, subCategory, { brands, minimumPrice, maximumPrice, sort })
        .then((result) => {
          setProducts(result.items);
          setCatalogTotal(result.total);
          setNextApiPage(2);
        })
        .catch((error: unknown) => {
          setProducts([]);
          setCatalogTotal(0);
          setCatalogError(error instanceof Error ? error.message : "Could not load products.");
        })
        .finally(() => setLoadingMore(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [brands, categoryMode, mainCategory, maximumPrice, minimumPrice, retryCount, search, sort, subCategory]);
  useEffect(() => {
    Promise.resolve().then(() => setWishlistIds(readWishlistIds()));
    void loadWishlist()
      .then((items) => setWishlistIds(new Set(items.map((item) => item.id))))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    void Promise.all([
      catalogApi.productFacets("brands"),
      catalogApi.productFacets("categories"),
    ])
      .then(([brandFacets, categoryValues]) => {
        setBrandOptions(
          [...new Set(brandFacets
            .filter((item) => (item.active_count ?? item.product_count) > 0)
            .map((item) => item.brand)
            .filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b)),
        );
        setCategoryFacets(categoryValues);
      })
      .catch(() => {
        setBrandOptions([]);
        setCategoryFacets([]);
      });
  }, []);

  useEffect(() => {
    const syncCart = () =>
      setCartProductIds(new Set(readCart().map((item) => item.product.id)));
    Promise.resolve().then(syncCart);
    window.addEventListener("sjs-cart-updated", syncCart);
    window.addEventListener("storage", syncCart);
    return () => {
      window.removeEventListener("sjs-cart-updated", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  useEffect(() => {
    const openProduct = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const card = target.closest<HTMLElement>(".products-market-grid article");
      const productName = card?.querySelector("h2")?.textContent?.trim();
      const selectedProduct = products.find(
        (item) => item.name === productName,
      );
      if (target.closest(".market-cart")) {
        if (selectedProduct && cartProductIds.has(selectedProduct.id)) {
          window.location.href = "/cart";
          return;
        }
        if (selectedProduct && requireAuth(`/products/${selectedProduct.id}`))
          addCartItem(selectedProduct);
        return;
      }
      if (target.closest("button")) return;
      if (selectedProduct)
        window.location.href = `/products/${selectedProduct.id}`;
    };
    document.addEventListener("click", openProduct);
    return () => document.removeEventListener("click", openProduct);
  }, [products, cartProductIds]);

  const mainCategories = useMemo(
    () => [...new Set(categoryFacets
      .filter((item) => (item.active_count ?? item.product_count) > 0)
      .map((item) => item.category_l1)
      .filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b)),
    [categoryFacets],
  );
  const subCategories = useMemo(
    () => [...new Set(categoryFacets
      .filter((item) => item.category_l1 === mainCategory && item.category_l2 && (item.active_count ?? item.product_count) > 0)
      .map((item) => item.category_l2 as string))].sort((a, b) => a.localeCompare(b)),
    [categoryFacets, mainCategory],
  );
  const filtered = useMemo(
    () =>
      products
        .filter((product) => {
          const query = search.toLowerCase();
          const price = Number(product.selling_price);
          return (
            (!query ||
              product.name.toLowerCase().includes(query) ||
              (product.brand || "").toLowerCase().includes(query)) &&
            (!mainCategory || product.category_l1 === mainCategory) &&
            (!subCategory || product.category_l2 === subCategory) &&
            (!brands.length ||
              Boolean(product.brand && brands.includes(product.brand))) &&
            (!minimumPrice || price >= Number(minimumPrice)) &&
            (!maximumPrice || price <= Number(maximumPrice))
          );
        })
        .sort((a, b) =>
          sort === "low"
            ? Number(a.selling_price) - Number(b.selling_price)
            : sort === "high"
              ? Number(b.selling_price) - Number(a.selling_price)
              : sort === "newest"
                ? new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime()
                : sort === "deals"
                  ? (Number(b.mrp) - Number(b.selling_price)) / Math.max(Number(b.mrp), 1) -
                  (Number(a.mrp) - Number(a.selling_price)) / Math.max(Number(a.mrp), 1)
                  : Number(b.featured_score) - Number(a.featured_score),
        ),
    [
      products,
      search,
      mainCategory,
      subCategory,
      brands,
      minimumPrice,
      maximumPrice,
      sort,
    ],
  );

  const priceBounds = initialPriceRange;

  // const calculatedPriceBounds = useMemo(() => {
  //   const prices = products
  //     .map((product) => Number(product.selling_price))
  //     .filter((price) => Number.isFinite(price) && price >= 0);

  //   if (!prices.length) {
  //     return {
  //       min: 0,
  //       max: 0,
  //     };
  //   }

  //   return {
  //     min: Math.min(...prices),
  //     max: Math.max(...prices),
  //   };
  // }, [products]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const shown = categoryMode ? filtered : filtered.slice((current - 1) * pageSize, current * pageSize);
  const filterChanged = () => setPage(1);
  const resetFilters = () => {
    window.location.assign("/products");
  };

  const hasActiveFilters =
    !!mainCategory ||
    !!subCategory ||
    brands.length > 0 ||
    !!minimumPrice ||
    !!maximumPrice ||
    !!search ||
    sort !== "popular";

  return (
    <main className="storefront products-list-page">
      <button
        className="mobile-filter-button"
        onClick={() => setMobileFilters(true)}
      >
        Filters
      </button>
      <div className="products-list-layout">
        <aside
          className={`products-filters ${mobileFilters ? "mobile-open" : ""}`}
        >
          <header>
            <h2>Filters</h2>
            <button onClick={() => setMobileFilters(false)}>×</button>
          </header>
          {hasActiveFilters && (
            <button
              className="clear-filters"
              onClick={resetFilters}
            >
              Clear all
            </button>
          )}
          <section>
            <h3>Main Category</h3>
            <select
              value={mainCategory}
              onChange={(event) => {
                setMainCategory(event.target.value);
                setSubCategory("");
                filterChanged();
              }}
            >
              <option value="">All categories</option>
              {mainCategories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </section>
          <section>
            <h3>Subcategory</h3>
            <select
              value={subCategory}
              disabled={!mainCategory || !subCategories.length}
              onChange={(event) => {
                setSubCategory(event.target.value);
                filterChanged();
              }}
            >
              <option value="">All subcategories</option>
              {subCategories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </section>
          <section>
            <h3>Brand</h3>
            <div className="filter-options-scroll">
              {brandOptions.map((brand) => (
                <label key={brand}>
                  <input
                    type="checkbox"
                    checked={brands.includes(brand)}
                    onChange={() => {
                      setBrands((currentBrands) =>
                        currentBrands.includes(brand)
                          ? currentBrands.filter((item) => item !== brand)
                          : [...currentBrands, brand],
                      );
                      filterChanged();
                    }}
                  />
                  <span>{brand}</span>
                </label>
              ))}
            </div>
          </section>
          <section>
            <h3>Price Range</h3>

            <div className="price-range-values">
              <strong>
                {/* ₹{minimumPrice || priceBounds.min.toFixed(0)} */}
                ₹{minimumPrice === "" ? priceBounds.min.toFixed(0) : minimumPrice}
              </strong>

              <span>—</span>

              <strong>
                {/* ₹{maximumPrice || priceBounds.max.toFixed(0)} */}
                ₹{maximumPrice === "" ? priceBounds.max.toFixed(0) : maximumPrice}
              </strong>
            </div>

            <div className="price-slider">
              <input
                className="price-slider-min"
                type="range"
                min={priceBounds.min}
                max={priceBounds.max}
                // value={Number(minimumPrice) || priceBounds.min}
                value={
                  minimumPrice === ""
                    ? priceBounds.min
                    : Number(minimumPrice)
                }
                onChange={(event) => {
                  const value = Number(event.target.value);

                  // if (maximumPrice && value > Number(maximumPrice)) {
                  //   return;
                  // }

                  if (
                    maximumPrice !== "" &&
                    value > Number(maximumPrice)
                  ) {
                    return;
                  }

                  setMinimumPrice(String(value));
                  filterChanged();
                }}
                aria-label="Minimum price"
              />

              <input
                className="price-slider-max"
                type="range"
                min={priceBounds.min}
                max={priceBounds.max}
                // value={Number(maximumPrice) || priceBounds.max}
                value={
                  maximumPrice === ""
                    ? priceBounds.max
                    : Number(maximumPrice)
                }
                onChange={(event) => {
                  const value = Number(event.target.value);

                  // if (minimumPrice && value < Number(minimumPrice)) {
                  //   return;
                  // }

                  if (
                    minimumPrice !== "" &&
                    value < Number(minimumPrice)
                  ) {
                    return;
                  }

                  setMaximumPrice(String(value));
                  filterChanged();
                }}
                aria-label="Maximum price"
              />
            </div>
            <div className="price-filter">

              {/* Minimum input */}
              <label>
                <span>Min price</span>

                <div className="price-input-wrapper">
                  <span className="currency-symbol">₹</span>

                  {/* <input
                    type="number"
                    min={priceBounds.min}
                    max={priceBounds.max}
                    value={
                      minimumPrice === ""
                        ? priceBounds.min
                        : minimumPrice
                    }
                    onChange={(event) => {
                      const value = event.target.value;

                      if (value === "") {
                        setMinimumPrice("");
                        filterChanged();
                        return;
                      }

                      const numberValue = Number(value);

                      if (
                        numberValue >= priceBounds.min &&
                        numberValue <= priceBounds.max &&
                        (
                          maximumPrice === "" ||
                          numberValue <= Number(maximumPrice)
                        )
                      ) {
                        setMinimumPrice(value);
                        filterChanged();
                      }
                    }}
                    aria-label="Minimum price"
                  /> */}
                  <input
                    type="number"
                    min={priceBounds.min}
                    max={priceBounds.max}
                    value={minimumPrice}
                    placeholder={priceBounds.min.toFixed(0)}
                    onChange={(event) => {
                      const value = event.target.value;

                      setMinimumPrice(value);
                      filterChanged();
                    }}
                    onBlur={() => {
                      if (minimumPrice === "") return;

                      const value = Number(minimumPrice);

                      if (value < priceBounds.min) {
                        setMinimumPrice(String(priceBounds.min));
                      } else if (value > priceBounds.max) {
                        setMinimumPrice(String(priceBounds.max));
                      } else if (
                        maximumPrice !== "" &&
                        value > Number(maximumPrice)
                      ) {
                        setMinimumPrice(maximumPrice);
                      }
                    }}
                    aria-label="Minimum price"
                  />
                </div>
              </label>

              {/* <i>—</i> */}

              {/* Maximum input */}
              <label>
                <span>Max price</span>

                <div className="price-input-wrapper">
                  <span className="currency-symbol">₹</span>

                  {/* <input
                    type="number"
                    min={priceBounds.min}
                    max={priceBounds.max}
                    value={
                      maximumPrice === ""
                        ? priceBounds.max
                        : maximumPrice
                    }
                    onChange={(event) => {
                      const value = event.target.value;

                      if (value === "") {
                        setMaximumPrice("");
                        filterChanged();
                        return;
                      }

                      const numberValue = Number(value);

                      if (
                        numberValue >= priceBounds.min &&
                        numberValue <= priceBounds.max &&
                        (
                          minimumPrice === "" ||
                          numberValue >= Number(minimumPrice)
                        )
                      ) {
                        setMaximumPrice(value);
                        filterChanged();
                      }
                    }}
                    aria-label="Maximum price"
                  /> */}
                  <input
                    type="number"
                    min={priceBounds.min}
                    max={priceBounds.max}
                    value={maximumPrice}
                    placeholder={priceBounds.max.toFixed(0)}
                    onChange={(event) => {
                      const value = event.target.value;

                      setMaximumPrice(value);
                      filterChanged();
                    }}
                    onBlur={() => {
                      if (maximumPrice === "") return;

                      const value = Number(maximumPrice);

                      if (value < priceBounds.min) {
                        setMaximumPrice(String(priceBounds.min));
                      } else if (value > priceBounds.max) {
                        setMaximumPrice(String(priceBounds.max));
                      } else if (
                        minimumPrice !== "" &&
                        value < Number(minimumPrice)
                      ) {
                        setMaximumPrice(minimumPrice);
                      }
                    }}
                    aria-label="Maximum price"
                  />
                </div>
              </label>

            </div>
          </section>

        </aside>
        {mobileFilters && (
          <button
            className="filter-backdrop"
            onClick={() => setMobileFilters(false)}
            aria-label="Close filters"
          />
        )}
        <section className="products-results">
          {catalogError && (
            <div className="products-list-error" role="alert">
              <span>{catalogError}</span>
              <button type="button" onClick={() => { setCatalogError(""); setRetryCount((count) => count + 1); }}>Try again</button>
            </div>
          )}
          <div className="products-top-row">
            <div className="products-breadcrumb">
              <Link href="/">Home</Link>
              <span>›</span>
              {/* <b>{subCategory || mainCategory || "All Products"}</b> */}
              <b>
                {subCategory ||
                  mainCategory ||
                  (brands.length === 1 ? `${brands[0]} Products` : "All Products")}
              </b>
            </div>
            <header>
              <nav>
                <b>Sort By</b>
                {[
                  ["popular", "Popularity"],
                  ["deals", "Best Deals"],
                  ["low", "Price — Low to High"],
                  ["high", "Price — High to Low"],
                  ["newest", "Newest First"],
                ].map(([value, label]) => (
                  <button
                    className={sort === value ? "active" : ""}
                    key={value}
                    onClick={() => {
                      setSort(value as Sort);
                      setPage(1);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </nav>
            </header>
          </div>
          {shown.length ? (
            <div className="products-market-grid">
              {shown.map((product) => {
                const image = productImageUrl(product, "l");
                const price = Number(product.selling_price);
                const mrp = Number(product.mrp);
                const discount =
                  mrp > price ? Math.round((1 - price / mrp) * 100) : 0;
                const inStock =
                  product.stock_status === "in_stock" &&
                  product.inventory_qty > 0;
                const inCart = cartProductIds.has(product.id);
                return (
                  <article key={product.id}>
                    <div className="market-image">
                      {image ? (
                        <img src={image} alt={product.name} />
                      ) : (
                        <div className="product-no-image">No image</div>
                      )}
                      <button
                        className={`market-heart ${wishlistIds.has(product.id) ? "active" : ""}`}
                        aria-label={`Wishlist ${product.name}`}
                        onClick={() =>
                          void toggleWishlist(
                            product.id,
                            `/products/${product.id}`,
                          ).then((active) =>
                            setWishlistIds((current) => {
                              const next = new Set(current);
                              if (active) next.add(product.id);
                              else next.delete(product.id);
                              return next;
                            }),
                          )
                        }
                      >
                        <Heart />
                      </button>
                    </div>
                    <h2>{product.name}</h2>
                    <div className="market-product-meta">
                      <span>{product.brand || "Generic"}</span>
                      <i>·</i>
                      <span>
                        {Number(product.unit_value)} {product.unit}
                      </span>
                    </div>
                    <div className="market-rating">
                      {Number(product.rating) > 0 ? (
                        <>
                          <span>{Number(product.rating).toFixed(1)}<Star /></span>
                          <small>Customer rating</small>
                        </>
                      ) : <small>No reviews yet</small>}
                    </div>
                    <div className="market-price">
                      <strong>₹{price.toFixed(0)}</strong>
                      {mrp > price && <del>₹{mrp.toFixed(0)}</del>}
                      {discount > 0 && <span>{discount}% off</span>}
                      <b className={inStock ? "in-stock" : "out-of-stock"}>
                        {inStock
                          ? `${product.inventory_qty} in stock`
                          : "Out of stock"}
                      </b>
                    </div>
                    {discount >= 20 && (
                      <em className="market-deal">Hot Deal</em>
                    )}
                    <button
                      className={`market-cart ${inCart ? "in-cart" : ""}`}
                      disabled={!inStock && !inCart}
                    >
                      <ShoppingCart />
                      {inCart
                        ? "Go to Cart"
                        : inStock
                          ? "Add to Cart"
                          : "Unavailable"}
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="products-list-empty">
              <h2>No products match these filters.</h2>

              <p>
                Try changing your filters or search keywords to find more products.
              </p>

              <div className="products-empty-actions">
                <button
                  className="clear-filters-btn"
                  onClick={resetFilters}
                >
                  Clear Filters
                </button>

                <Link
                  href="/"
                  className="browse-products-btn"
                >
                  Continue Shopping
                </Link>
              </div>
            </div>
          )}
          {categoryMode && <div ref={loadMoreRef} className="products-infinite-status">{loadingMore ? "Loading more products..." : products.length < catalogTotal ? "Scroll for more products" : `All ${catalogTotal} products loaded`}</div>}
          {!categoryMode && pages > 1 && (
            <div className="products-pagination">
              <button
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
              >
                Previous
              </button>
              <span>
                Page {current} of {pages}
              </span>
              <button
                disabled={current === pages}
                onClick={() => setPage(current + 1)}
              >
                Next
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
