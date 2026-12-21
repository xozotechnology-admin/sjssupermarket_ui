"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import type { Category } from "../features/categories/types";

const visibleCategoryCount = 10;

export default function CategoryMegaNav({ categories }: { categories: Category[] }) {
  const [openCategoryId, setOpenCategoryId] = useState<string | null>(null);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const mainCategories = categories.filter((item) => !item.parent_id);
  const [openOverflowChildId, setOpenOverflowChildId] = useState<string | null>(null);

  useEffect(() => {
    if (!overflowOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".category-overflow")) {
        setOverflowOpen(false);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [overflowOpen]);

  const visibleCategories = mainCategories.slice(0, visibleCategoryCount);
  const overflowCategories = mainCategories.slice(visibleCategoryCount);

  return (
    <div className="shop-category-strip category-mega-nav">
      <div className="category-nav-item">
        <Link className="category-nav-trigger" href="/products" onClick={() => {
          setOpenCategoryId(null);
          setOverflowOpen(false);
          setOpenOverflowChildId(null);
        }}>
          All Products
        </Link>
      </div>
      {visibleCategories.map((parent) => {
        const children = categories.filter((item) => item.parent_id === parent.id);

        return (
          <div className={`category-nav-item ${openCategoryId === parent.id ? "open" : ""}`} key={parent.id}>
            <a
              className="category-nav-trigger"
              href={`/products?category=${encodeURIComponent(parent.name)}`}
              onClick={(event) => {
                if (children.length > 0 && window.matchMedia("(max-width: 1024px)").matches) {
                  event.preventDefault();
                  setOpenCategoryId((current) => current === parent.id ? null : parent.id);
                  setOverflowOpen(false);
                }
              }}
            >
              {parent.name}
              {children.length > 0 && <svg className="category-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>}
            </a>

            {children.length > 0 && (
              <div className="category-mega-menu">
                <div className="category-mega-grid">
                  {children.map((child) => (
                    <a
                      key={child.id}
                      href={`/products?category=${encodeURIComponent(child.name)}`}
                    >
                      {child.name}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {overflowCategories.length > 0 &&
        <div className={`category-overflow ${overflowOpen ? "open" : ""}`}>
          <button
            className="category-overflow-trigger"
            style={{ border: 0, background: "transparent", color: "#4d5766" }}
            type="button"
            aria-label="More categories"
            onClick={() => {
              setOverflowOpen((current) => !current);
              setOpenCategoryId(null);
            }}
          >
            »
          </button>
          <div className="category-overflow-menu">
            {/* {overflowCategories.map((parent) => {
              const children = categories.filter((item) => item.parent_id === parent.id);
              return <div className="category-overflow-item" key={parent.id}>
                <a href={`/products?category=${encodeURIComponent(parent.name)}`}>{parent.name}{children.length > 0 && <span>›</span>}</a>
                {children.length > 0 && <div className="category-overflow-children">{children.map((child) => <a key={child.id} href={`/products?category=${encodeURIComponent(child.name)}`}>{child.name}</a>)}</div>}
              </div>;
            })} */}
            {overflowCategories.map((parent) => {
              const children = categories.filter((item) => item.parent_id === parent.id);
              return (
                <div className="category-overflow-item" key={parent.id}>

                  <a href={`/products?category=${encodeURIComponent(parent.name)}`}
                    onClick={(event) => {
                      if (children.length > 0 && window.matchMedia("(max-width: 1024px)").matches) {
                        event.preventDefault();
                        setOpenOverflowChildId((current) => (current === parent.id ? null : parent.id));
                      }
                    }}
                  >
                    {parent.name}
                    {children.length > 0 && <span>›</span>}
                  </a>
                  {children.length > 0 && (
                    <div className={`category-overflow-children ${openOverflowChildId === parent.id ? "open" : ""}`}>
                      {children.map((child) => (
                        <a key={child.id} href={`/products?category=${encodeURIComponent(child.name)}`}>
                          {child.name}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>}
    </div>
  );
}
