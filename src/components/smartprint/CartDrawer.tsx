import { useState } from "react";
import { ShoppingBag, X, Plus, Minus, Trash2, ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/printing";

export function CartDrawer() {
  const [open, setOpen] = useState(false);
  const { items, totalCount, totalPrice, updateQuantity, clear } = useCart();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="relative flex items-center justify-center rounded-xl border border-input bg-background/80 p-2 text-foreground transition-colors hover:bg-accent"
        aria-label="View shopping cart"
      >
        <ShoppingBag className="size-5" />
        {totalCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground animate-in zoom-in-50">
            {totalCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-background/60 backdrop-blur-sm animate-in fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-card p-6 shadow-2xl border-l border-border animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="size-5 text-primary" />
                <h2 className="font-display text-lg font-bold">Your Stationery Cart</h2>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <ShoppingBag className="size-7" />
                </div>
                <h3 className="mt-4 font-display text-base font-semibold">Your cart is empty</h3>
                <p className="mt-1 text-sm text-muted-foreground">Browse our stationery catalog to add items.</p>
                <Button
                  className="mt-6 rounded-xl"
                  onClick={() => setOpen(false)}
                  asChild
                >
                  <Link to="/stationery">Shop Stationery</Link>
                </Button>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto py-4 space-y-3">
                  {items.map((item) => (
                    <div
                      key={`${item.productId}-${item.variantId || "base"}`}
                      className="flex items-center justify-between rounded-xl border border-border p-3 bg-background"
                    >
                      <div className="flex-1 pr-3">
                        <p className="font-semibold text-sm leading-snug">{item.name}</p>
                        {item.variantTitle && (
                          <p className="text-xs text-muted-foreground">{item.variantTitle}</p>
                        )}
                        <p className="mt-1 text-xs font-semibold text-primary">
                          {formatMoney(item.price)} each
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center rounded-lg border border-input bg-card">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.variantId, item.quantity - 1)}
                            className="p-1 hover:bg-accent text-muted-foreground"
                            disabled={item.quantity <= 1}
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-semibold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.variantId, item.quantity + 1)}
                            className="p-1 hover:bg-accent text-muted-foreground"
                            disabled={item.quantity >= item.maxStock}
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.variantId, 0)}
                          className="p-1.5 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-border pt-4 space-y-4">
                  <div className="flex items-center justify-between text-base font-bold">
                    <span>Total Amount</span>
                    <span className="text-primary">{formatMoney(totalPrice)}</span>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="w-1/3 rounded-xl text-xs"
                      onClick={clear}
                    >
                      Clear
                    </Button>
                    <Button
                      className="w-2/3 rounded-xl font-semibold gap-1.5"
                      onClick={() => setOpen(false)}
                      asChild
                    >
                      <Link to="/stationery/checkout">
                        Checkout <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
