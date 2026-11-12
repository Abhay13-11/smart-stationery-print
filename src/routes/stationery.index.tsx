import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, ShoppingBag, Check, AlertCircle, BookOpen, PenTool, Folder, FileText, Calculator } from "lucide-react";
import { toast } from "sonner";

import { StudentShell } from "@/components/smartprint/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getStationeryCatalogue } from "@/lib/stationery.functions";
import { getPrintConfig } from "@/lib/print.functions";
import { formatMoney } from "@/lib/printing";
import { addToCart } from "@/lib/cart";

export const Route = createFileRoute("/stationery/")({
  head: () => ({
    meta: [
      { title: "Campus Stationery Store — Smart Stationery Print" },
      { name: "description", content: "Order notebooks, practical files, pens, calculators and paper directly from the campus stationery shop." },
    ],
  }),
  component: StationeryCataloguePage,
});

function StationeryCataloguePage() {
  const { data: config } = useQuery({ queryKey: ["print-config"], queryFn: () => getPrintConfig() });
  const { data: catalogue, isLoading } = useQuery({
    queryKey: ["stationery-catalogue"],
    queryFn: () => getStationeryCatalogue(),
  });

  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  const categories = catalogue?.categories ?? [];
  const products = catalogue?.products ?? [];

  const filteredProducts = products.filter((p) => {
    if (selectedCategory !== "ALL" && p.category_id !== selectedCategory) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.name.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q);
    }
    return true;
  });

  function handleAddToCart(product: any) {
    const selectedVariantId = selectedVariants[product.id];
    const variant = product.variants?.find((v: any) => v.id === selectedVariantId);

    const price = variant ? Number(variant.price) : Number(product.base_price);
    const maxStock = variant ? variant.stock_quantity : product.stock_quantity;

    if (maxStock <= 0) {
      toast.error("This item is currently out of stock.");
      return;
    }

    addToCart(
      {
        productId: product.id,
        variantId: variant ? variant.id : null,
        name: product.name,
        variantTitle: variant ? variant.title : null,
        price,
        imageUrl: product.image_url,
        maxStock,
      },
      1,
    );

    toast.success(`Added ${product.name}${variant ? ` (${variant.title})` : ""} to cart!`);
  }

  return (
    <StudentShell storeName={config?.storeName}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Campus Stationery Store</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Practical files, registers, spiral notebooks, drawing sheets and calculators ready for counter pickup.
          </p>
        </div>

        {/* Search & Categories */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Search products (e.g. practical file, notebook, pilot pen)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 pl-10 rounded-xl"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <Button
            size="sm"
            variant={selectedCategory === "ALL" ? "default" : "outline"}
            className="rounded-full text-xs font-semibold shrink-0"
            onClick={() => setSelectedCategory("ALL")}
          >
            All Products
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat.id}
              size="sm"
              variant={selectedCategory === cat.id ? "default" : "outline"}
              className="rounded-full text-xs font-semibold shrink-0"
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.name}
            </Button>
          ))}
        </div>

        {/* Product Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-muted/60 animate-pulse border border-border" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="surface p-10 text-center rounded-2xl">
            <BookOpen className="mx-auto size-10 text-muted-foreground/60" />
            <h3 className="mt-3 font-display text-base font-semibold">No products found</h3>
            <p className="mt-1 text-sm text-muted-foreground">Try adjusting your search or category filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((product) => {
              const hasVariants = product.variants && product.variants.length > 0;
              const currentVariantId = selectedVariants[product.id] || (hasVariants ? product.variants[0].id : null);
              const activeVariant = product.variants?.find((v: any) => v.id === currentVariantId);
              const displayPrice = activeVariant ? Number(activeVariant.price) : Number(product.base_price);
              const stock = activeVariant ? activeVariant.stock_quantity : product.stock_quantity;
              const inStock = stock > 0;

              return (
                <div
                  key={product.id}
                  className="surface flex flex-col justify-between p-5 rounded-2xl border border-border transition-all hover:border-primary/40 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-block rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        {product.sku || "STATIONERY"}
                      </span>
                      <span
                        className={`text-xs font-semibold ${inStock ? "text-success" : "text-destructive"}`}
                      >
                        {inStock ? `${stock} in stock` : "Out of stock"}
                      </span>
                    </div>

                    <h3 className="mt-2.5 font-display text-base font-bold leading-snug">{product.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {product.description || "High-grade campus stationery standard."}
                    </p>

                    {hasVariants && (
                      <div className="mt-3">
                        <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                          Select Variant
                        </label>
                        <select
                          className="w-full rounded-lg border border-input bg-card px-2.5 py-1.5 text-xs font-medium"
                          value={currentVariantId || ""}
                          onChange={(e) =>
                            setSelectedVariants((prev) => ({ ...prev, [product.id]: e.target.value }))
                          }
                        >
                          {product.variants.map((v: any) => (
                            <option key={v.id} value={v.id}>
                              {v.title} — {formatMoney(Number(v.price))} ({v.stock_quantity} left)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-border flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Price</p>
                      <p className="font-display text-lg font-bold text-foreground">
                        {formatMoney(displayPrice)}
                      </p>
                    </div>

                    <Button
                      size="sm"
                      disabled={!inStock}
                      onClick={() => handleAddToCart(product)}
                      className="rounded-xl font-semibold gap-1.5 shadow-sm"
                    >
                      <ShoppingBag className="size-4" /> Add
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
