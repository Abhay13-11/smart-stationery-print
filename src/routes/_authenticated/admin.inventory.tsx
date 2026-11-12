import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Package, Plus, AlertTriangle, ArrowUpDown, Loader2, Edit3 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAdminProducts, saveStationeryProduct, adjustStock } from "@/lib/admin.functions";
import { formatMoney } from "@/lib/printing";

export const Route = createFileRoute("/_authenticated/admin/inventory")({
  head: () => ({
    meta: [{ title: "Inventory & Products — Admin" }],
  }),
  component: AdminInventoryPage,
});

function AdminInventoryPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-products"],
    queryFn: () => getAdminProducts(),
  });

  const [adjustingProduct, setAdjustingProduct] = useState<any | null>(null);
  const [stockDelta, setStockDelta] = useState<string>("10");
  const [adjustReason, setAdjustReason] = useState<string>("Supplier Restock");
  const [adjustType, setAdjustType] = useState<"RESTOCK" | "ADJUSTMENT" | "DAMAGE">("RESTOCK");

  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [pName, setPName] = useState("");
  const [pSku, setPSku] = useState("");
  const [pPrice, setPPrice] = useState("50");
  const [pStock, setPStock] = useState("20");
  const [pCatId, setPCatId] = useState<string>("");

  const products = data?.products ?? [];
  const categories = data?.categories ?? [];

  const lowStockCount = products.filter((p: any) => p.stock_quantity <= p.low_stock_threshold).length;

  const saveProductMut = useMutation({
    mutationFn: async () => {
      if (!pName.trim()) throw new Error("Product name is required");
      const payload: {
        id?: string;
        categoryId: string | null;
        name: string;
        sku?: string;
        basePrice: number;
        stockQuantity: number;
      } = {
        categoryId: pCatId || null,
        name: pName.trim(),
        basePrice: parseFloat(pPrice) || 0,
        stockQuantity: parseInt(pStock, 10) || 0,
      };
      if (editingProduct?.id) payload.id = editingProduct.id;
      if (pSku.trim()) payload.sku = pSku.trim();
      return saveStationeryProduct({ data: payload });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Product saved successfully.");
      setEditingProduct(null);
      setIsNewProduct(false);
    },
    onError: (err: any) => toast.error(err.message || "Failed to save product"),
  });

  const adjustStockMut = useMutation({
    mutationFn: async () => {
      if (!adjustingProduct) return;
      const delta = parseInt(stockDelta, 10);
      if (isNaN(delta) || delta === 0) throw new Error("Invalid quantity change");
      return adjustStock({
        data: {
          productId: adjustingProduct.id,
          changeType: adjustType,
          quantityDelta: delta,
          reason: adjustReason.trim() || "Stock count adjustment",
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Stock updated.");
      setAdjustingProduct(null);
    },
    onError: (err: any) => toast.error(err.message || "Failed to adjust stock"),
  });

  function startEdit(p: any) {
    setEditingProduct(p);
    setIsNewProduct(false);
    setPName(p.name);
    setPSku(p.sku || "");
    setPPrice(String(p.base_price));
    setPStock(String(p.stock_quantity));
    setPCatId(p.category_id || "");
  }

  function startCreate() {
    setEditingProduct({});
    setIsNewProduct(true);
    setPName("");
    setPSku("");
    setPPrice("50");
    setPStock("20");
    setPCatId(categories[0]?.id || "");
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Inventory & Stationery Products</h1>
          <p className="text-sm text-muted-foreground">
            Manage catalogue items, track stock quantities, and record restocking events with full audit history.
          </p>
        </div>
        <Button onClick={startCreate} className="rounded-xl font-semibold gap-1.5">
          <Plus className="size-4" /> Add Product
        </Button>
      </div>

      {lowStockCount > 0 && (
        <div className="surface flex items-center gap-3 p-4 rounded-xl border border-warning/40 bg-warning/10 text-warning-foreground">
          <AlertTriangle className="size-5 text-warning shrink-0" />
          <p className="text-sm">
            <strong>{lowStockCount} product(s)</strong> are running low on stock. Please restock soon.
          </p>
        </div>
      )}

      {/* Product List */}
      <div className="surface rounded-2xl border border-border overflow-hidden">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="p-3.5">SKU / Item</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Price</th>
                  <th className="p-3.5">Stock</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((p: any) => {
                  const isLow = p.stock_quantity <= p.low_stock_threshold;
                  const cat = categories.find((c: any) => c.id === p.category_id);

                  return (
                    <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                      <td className="p-3.5">
                        <span className="font-mono text-[10px] text-muted-foreground block">{p.sku || "—"}</span>
                        <span className="font-semibold text-sm">{p.name}</span>
                      </td>
                      <td className="p-3.5 text-xs text-muted-foreground">{cat?.name || "General"}</td>
                      <td className="p-3.5 font-bold">{formatMoney(Number(p.base_price))}</td>
                      <td className="p-3.5">
                        <span
                          className={`font-bold font-mono ${
                            p.stock_quantity === 0
                              ? "text-destructive"
                              : isLow
                                ? "text-warning"
                                : "text-foreground"
                          }`}
                        >
                          {p.stock_quantity}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            p.stock_quantity === 0
                              ? "bg-destructive/15 text-destructive"
                              : isLow
                                ? "bg-warning/15 text-warning"
                                : "bg-success/15 text-success"
                          }`}
                        >
                          {p.stock_quantity === 0 ? "OUT OF STOCK" : isLow ? "LOW STOCK" : "IN STOCK"}
                        </span>
                      </td>
                      <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setAdjustingProduct(p);
                            setStockDelta("20");
                          }}
                          className="h-8 rounded-lg text-xs gap-1"
                        >
                          <ArrowUpDown className="size-3.5" /> Adjust Stock
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => startEdit(p)}
                          className="h-8 rounded-lg text-xs"
                        >
                          <Edit3 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adjust Stock Dialog */}
      {adjustingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60 backdrop-blur-sm p-4">
          <div className="surface w-full max-w-md p-6 rounded-2xl border border-border shadow-2xl space-y-4">
            <h3 className="font-display text-lg font-bold">Adjust Stock: {adjustingProduct.name}</h3>
            <p className="text-xs text-muted-foreground">Current Stock: {adjustingProduct.stock_quantity} units</p>

            <div>
              <Label className="text-xs">Adjustment Type</Label>
              <select
                className="mt-1 w-full rounded-xl border border-input bg-card p-2.5 text-xs font-semibold"
                value={adjustType}
                onChange={(e) => setAdjustType(e.target.value as any)}
              >
                <option value="RESTOCK">Supplier Restock (Add units)</option>
                <option value="ADJUSTMENT">Inventory Audit Correction</option>
                <option value="DAMAGE">Damaged / Expired / Discarded</option>
              </select>
            </div>

            <div>
              <Label className="text-xs">Quantity Change (+ or -)</Label>
              <Input
                type="number"
                value={stockDelta}
                onChange={(e) => setStockDelta(e.target.value)}
                placeholder="+25 or -5"
                className="mt-1 h-10 rounded-xl"
              />
            </div>

            <div>
              <Label className="text-xs">Audit Reason / Note</Label>
              <Input
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g. Received new shipment from vendor"
                className="mt-1 h-10 rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setAdjustingProduct(null)} className="rounded-xl">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => adjustStockMut.mutate()}
                disabled={adjustStockMut.isPending}
                className="rounded-xl"
              >
                {adjustStockMut.isPending ? "Saving..." : "Apply Adjustment"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit / Create Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProductMut.mutate();
            }}
            className="surface w-full max-w-lg p-6 rounded-2xl border border-border shadow-2xl space-y-4"
          >
            <h3 className="font-display text-lg font-bold">
              {isNewProduct ? "Add New Stationery Product" : "Edit Product"}
            </h3>

            <div>
              <Label className="text-xs">Product Name *</Label>
              <Input
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="e.g. Classmate Spiral Notebook A4"
                className="mt-1 h-10 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">SKU Code</Label>
                <Input
                  value={pSku}
                  onChange={(e) => setPSku(e.target.value)}
                  placeholder="e.g. NOTE-SP-A4"
                  className="mt-1 h-10 rounded-xl"
                />
              </div>

              <div>
                <Label className="text-xs">Category</Label>
                <select
                  className="mt-1 w-full rounded-xl border border-input bg-card p-2 text-xs font-medium h-10"
                  value={pCatId}
                  onChange={(e) => setPCatId(e.target.value)}
                >
                  <option value="">(Select Category)</option>
                  {categories.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Price (INR) *</Label>
                <Input
                  required
                  type="number"
                  step="0.5"
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="mt-1 h-10 rounded-xl"
                />
              </div>

              <div>
                <Label className="text-xs">Initial Stock *</Label>
                <Input
                  required
                  type="number"
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="mt-1 h-10 rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingProduct(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saveProductMut.isPending} className="rounded-xl">
                {saveProductMut.isPending ? "Saving..." : "Save Product"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
