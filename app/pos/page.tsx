'use client';

import { useProperty } from '@/components/providers/property-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { gql, TypedDocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { format } from 'date-fns';
import {
  BedDouble,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Flame,
  IceCream,
  Layers,
  Loader2,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  propertyId: string;
}

interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  price: number;
  Product?: Product | null;
}

interface Order {
  id: string;
  propertyId: string;
  tenantId: string;
  bookingId?: string | null;
  tableNumber?: string | null;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  totalAmount: number;
  createdAt: string;
  OrderItem: OrderItem[];
}

interface BookingOption {
  id: string;
  status: string;
  Guest?: { id: string; name: string; phone?: string | null } | null;
  BookingRoom?: Array<{ id: string; Room?: { id: string; roomNumber: string } | null }> | null;
}

const GET_POS_DATA: TypedDocumentNode<
  { products: Product[]; orders: Order[]; bookings: BookingOption[] },
  { propertyId: string }
> = gql`
  query GetPOSData($propertyId: String!) {
    products(propertyId: $propertyId) {
      id
      name
      category
      price
      stock
      isActive
      outletId
      tenantId
      outlet {
        id
        name
        code
        category
        price
      }
    }
    orders(propertyId: $propertyId) {
      id
      propertyId
      tenantId
      bookingId
      tableNumber
      status
      totalAmount
      createdAt
      OrderItem {
        id
        productId
        quantity
        price
        Product {
          id
          name
          category
          price
        }
      }
    }
    bookings(propertyId: $propertyId) {
      id
      status
      Guest {
        id
        name
        phone
      }
      BookingRoom {
        id
        Room {
          id
          roomNumber
        }
      }
    }
  }
`;

const CREATE_ORDER_MUTATION: TypedDocumentNode<
  { createOrder: Order },
  { input: { propertyId: string; bookingId?: string; tableNumber?: string; items: Array<{ productId: string; quantity: number; price: number }> } }
> = gql`
  mutation CreatePOSOrder($input: CreateOrderInput!) {
    createOrder(input: $input) {
      id
      propertyId
      status
      totalAmount
    }
  }
`;

const UPDATE_ORDER_STATUS_MUTATION: TypedDocumentNode<
  { updateOrderStatus: Order },
  { id: string; status: 'PENDING' | 'COMPLETED' | 'CANCELLED' }
> = gql`
  mutation UpdatePOSOrderStatus($id: ID!, $status: OrderStatus!) {
    updateOrderStatus(id: $id, status: $status) {
      id
      status
    }
  }
`;

const CREATE_PRODUCT_MUTATION: TypedDocumentNode<
  { createProduct: Product },
  { input: { name: string; category: string; price: number; propertyId: string } }
> = gql`
  mutation CreatePOSProduct($input: CreateProductInput!) {
    createProduct(input: $input) {
      id
      name
      category
      price
      propertyId
    }
  }
`;

const DELETE_PRODUCT_MUTATION: TypedDocumentNode<
  { deleteProduct: boolean },
  { id: ID }
> = gql`
  mutation DeletePOSProduct($id: ID!) {
    deleteProduct(id: $id)
  }
`;

type ID = string;

interface CartItem {
  product: Product;
  quantity: number;
}

export default function POSPage() {
  const { currentProperty } = useProperty();
  const propertyId = currentProperty?.id || '';

  const [activeTab, setActiveTab] = useState<'pos' | 'kds' | 'menu'>('pos');
  const [orderType, setOrderType] = useState<'DINE_IN' | 'ROOM_SERVICE' | 'TAKEAWAY'>('DINE_IN');
  const [tableNumber, setTableNumber] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // New Product Modal
  const [isNewProductOpen, setIsNewProductOpen] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('Mains');
  const [newProductPrice, setNewProductPrice] = useState('');

  const { data, loading, refetch } = useQuery(GET_POS_DATA, {
    variables: { propertyId },
    skip: !propertyId,
    pollInterval: 15000,
  });

  const [createOrder] = useMutation(CREATE_ORDER_MUTATION);
  const [updateOrderStatus] = useMutation(UPDATE_ORDER_STATUS_MUTATION);
  const [createProduct, { loading: isCreatingProduct }] = useMutation(CREATE_PRODUCT_MUTATION);
  const [deleteProduct] = useMutation(DELETE_PRODUCT_MUTATION);

  const products = data?.products || [];
  const orders = data?.orders || [];
  const bookings = (data?.bookings || []).filter((b) => b.status === 'CHECKED_IN' || b.status === 'CONFIRMED');

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => set.add(p.category));
    return ['ALL', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCategory = selectedCategory === 'ALL' || p.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => setCart([]);

  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    if (orderType === 'DINE_IN' && !tableNumber.trim()) {
      alert('Please enter a Table Number for Dine-In orders.');
      return;
    }
    if (orderType === 'ROOM_SERVICE' && !selectedBookingId) {
      alert('Please select an active Room / Guest Stay for Room Service.');
      return;
    }

    setIsSubmittingOrder(true);
    try {
      await createOrder({
        variables: {
          input: {
            propertyId,
            tableNumber: orderType === 'DINE_IN' ? `Table ${tableNumber.trim()}` : orderType === 'TAKEAWAY' ? 'Takeaway' : undefined,
            bookingId: orderType === 'ROOM_SERVICE' ? selectedBookingId : undefined,
            items: cart.map((item) => ({
              productId: item.product.id,
              quantity: item.quantity,
              price: item.product.price,
            })),
          },
        },
      });

      clearCart();
      setTableNumber('');
      setSelectedBookingId('');
      await refetch();
      setActiveTab('kds');
    } catch (err: any) {
      console.error('Failed to place order:', err);
      alert(err.message || 'Failed to place order');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, status: 'PENDING' | 'COMPLETED' | 'CANCELLED') => {
    try {
      await updateOrderStatus({
        variables: { id: orderId, status },
      });
      await refetch();
    } catch (err: any) {
      console.error('Failed to update status:', err);
      alert(err.message || 'Status update failed');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductName.trim() || !newProductPrice) return;

    try {
      await createProduct({
        variables: {
          input: {
            name: newProductName.trim(),
            category: newProductCategory.trim(),
            price: Number(newProductPrice),
            propertyId,
          },
        },
      });

      setNewProductName('');
      setNewProductPrice('');
      setIsNewProductOpen(false);
      await refetch();
    } catch (err: any) {
      console.error('Create product failed:', err);
      alert(err.message || 'Failed to create product');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Are you sure you want to delete this menu item?')) return;
    try {
      await deleteProduct({ variables: { id } });
      await refetch();
    } catch (err: any) {
      console.error('Delete product failed:', err);
      alert(err.message || 'Failed to delete product');
    }
  };

  const pendingOrders = orders.filter((o) => o.status === 'PENDING');
  const completedOrders = orders.filter((o) => o.status === 'COMPLETED');

  if (!propertyId) {
    return (
      <div className="p-12 text-center text-slate-400 font-bold uppercase tracking-widest">
        Please select a property to open POS & Kitchen.
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary text-white rounded-2xl shadow-lg shadow-primary/20">
              <UtensilsCrossed className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                Point of Sale & Kitchen
              </h1>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {currentProperty?.name} • Restaurant, Room Service & Kitchen Workflow
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Button
            onClick={() => setIsNewProductOpen(true)}
            className="rounded-xl font-bold bg-slate-900 hover:bg-slate-800 text-white gap-2 shadow-sm"
          >
            <Plus className="h-4 w-4" /> Add Menu Item
          </Button>
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)} className="space-y-6">
        <TabsList className="bg-slate-100 p-1.5 rounded-2xl grid grid-cols-3 max-w-md h-auto">
          <TabsTrigger
            value="pos"
            className="rounded-xl font-black text-xs py-2.5 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm flex items-center gap-2"
          >
            <ShoppingCart className="h-4 w-4" /> Order Pad
          </TabsTrigger>
          <TabsTrigger
            value="kds"
            className="rounded-xl font-black text-xs py-2.5 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm flex items-center gap-2 relative"
          >
            <ChefHat className="h-4 w-4" /> Kitchen (KDS)
            {pendingOrders.length > 0 && (
              <span className="h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                {pendingOrders.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="menu"
            className="rounded-xl font-black text-xs py-2.5 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm flex items-center gap-2"
          >
            <Layers className="h-4 w-4" /> Menu Catalog
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: POS ORDER PAD */}
        <TabsContent value="pos" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Catalog & Items (Left 8 Cols) */}
            <div className="lg:col-span-8 space-y-6">
              {/* Outlet Selector & Search */}
              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-100">
                    <button
                      onClick={() => setOrderType('DINE_IN')}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${orderType === 'DINE_IN' ? 'bg-primary text-white shadow-md shadow-primary/20' : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      Dine-In
                    </button>
                    <button
                      onClick={() => setOrderType('ROOM_SERVICE')}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${orderType === 'ROOM_SERVICE' ? 'bg-primary text-white shadow-md shadow-primary/20' : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      Room Service
                    </button>
                    <button
                      onClick={() => setOrderType('TAKEAWAY')}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${orderType === 'TAKEAWAY' ? 'bg-primary text-white shadow-md shadow-primary/20' : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      Takeaway
                    </button>
                  </div>

                  <div className="relative flex-1 min-w-50">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Search menu items..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 h-11 bg-slate-50 border-slate-100 rounded-xl text-xs font-medium"
                    />
                  </div>
                </div>

                {/* Conditional Destination */}
                {orderType === 'DINE_IN' && (
                  <div className="pt-2 flex items-center gap-3">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">Table No. *</Label>
                    <Input
                      placeholder="e.g. 4, 12, T-01"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      className="w-48 h-10 bg-slate-50 border-slate-100 rounded-xl text-xs font-bold"
                    />
                  </div>
                )}

                {orderType === 'ROOM_SERVICE' && (
                  <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">Charge to Room *</Label>
                    <select
                      value={selectedBookingId}
                      onChange={(e) => setSelectedBookingId(e.target.value)}
                      className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 w-full sm:w-80"
                    >
                      <option value="">-- Select Active Stay --</option>
                      {bookings.map((b) => {
                        const roomNum = b.BookingRoom?.[0]?.Room?.roomNumber || 'Room';
                        const guestName = b.Guest?.name || 'Guest';
                        return (
                          <option key={b.id} value={b.id}>
                            Room {roomNum} — {guestName} ({b.status})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider shrink-0 transition-all ${selectedCategory === cat
                        ? 'bg-slate-900 text-white shadow-md'
                        : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
                      }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Items Grid */}
              {loading ? (
                <div className="p-16 flex flex-col items-center justify-center space-y-3">
                  <Loader2 className="h-8 w-8 text-primary animate-spin" />
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Loading Menu...</p>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-16 bg-white rounded-3xl border border-slate-100 text-center space-y-4">
                  <UtensilsCrossed className="h-10 w-10 text-slate-300 mx-auto" />
                  <div>
                    <h3 className="text-base font-black text-slate-900">No items found</h3>
                    <p className="text-xs text-slate-400 font-medium">Add products to your catalog to begin taking orders.</p>
                  </div>
                  <Button onClick={() => setIsNewProductOpen(true)} className="rounded-xl font-bold bg-primary text-white">
                    <Plus className="h-4 w-4 mr-2" /> Add First Item
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {filteredProducts.map((product) => (
                    <Card
                      key={product.id}
                      onClick={() => addToCart(product)}
                      className="cursor-pointer hover:border-primary/50 hover:shadow-md transition-all rounded-2xl overflow-hidden group bg-white border-slate-100"
                    >
                      <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
                        <div className="space-y-1">
                          <Badge variant="outline" className="text-[9px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-none px-2 py-0.5 rounded-md">
                            {product.category}
                          </Badge>
                          <h4 className="text-sm font-black text-slate-900 group-hover:text-primary transition-colors">
                            {product.name}
                          </h4>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-slate-50">
                          <span className="text-base font-black text-slate-900">₹{product.price.toLocaleString()}</span>
                          <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                            <Plus className="h-4 w-4" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Cart / Order Summary Pad (Right 4 Cols) */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white rounded-3xl border border-slate-100 shadow-xl p-6 sticky top-24 space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5 text-primary" />
                    <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">Current Order</h3>
                  </div>
                  {cart.length > 0 && (
                    <button
                      onClick={clearCart}
                      className="text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-rose-500"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Cart Items List */}
                {cart.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 space-y-2">
                    <ShoppingCart className="h-8 w-8 mx-auto stroke-1" />
                    <p className="text-xs font-bold uppercase tracking-wider">Cart is empty</p>
                    <p className="text-[11px] text-slate-400 font-medium">Click items on the left to add to this order</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-85 overflow-y-auto pr-1">
                    {cart.map(({ product, quantity }) => (
                      <div
                        key={product.id}
                        className="p-3.5 bg-slate-50 rounded-2xl flex items-center justify-between gap-3 border border-slate-100"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-black text-slate-900 truncate">{product.name}</p>
                          <p className="text-[10px] font-bold text-slate-400">₹{product.price} each</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center bg-white rounded-xl border border-slate-200 px-1.5 py-0.5 shadow-sm">
                            <button
                              onClick={() => updateCartQuantity(product.id, -1)}
                              className="px-1.5 py-0.5 text-slate-500 hover:text-slate-900 font-black text-xs"
                            >
                              -
                            </button>
                            <span className="px-2 text-xs font-black text-slate-900">{quantity}</span>
                            <button
                              onClick={() => updateCartQuantity(product.id, 1)}
                              className="px-1.5 py-0.5 text-slate-500 hover:text-slate-900 font-black text-xs"
                            >
                              +
                            </button>
                          </div>
                          <span className="text-xs font-black text-slate-900 w-16 text-right">
                            ₹{(product.price * quantity).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Totals Breakdown */}
                {cart.length > 0 && (
                  <div className="space-y-3 border-t border-slate-100 pt-4 text-xs font-bold">
                    <div className="flex justify-between text-slate-500">
                      <span>Items Count</span>
                      <span className="text-slate-900">{cart.reduce((a, c) => a + c.quantity, 0)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Subtotal</span>
                      <span className="text-slate-900">₹{cartSubtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center text-base font-black text-slate-900 pt-2 border-t border-slate-100">
                      <span>Total Amount</span>
                      <span className="text-xl text-primary">₹{cartSubtotal.toLocaleString()}</span>
                    </div>

                    <Button
                      disabled={isSubmittingOrder}
                      onClick={handlePlaceOrder}
                      className="w-full h-12 rounded-2xl font-black bg-slate-900 hover:bg-slate-800 text-white gap-2 shadow-lg shadow-slate-900/10 text-sm mt-4"
                    >
                      {isSubmittingOrder ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Placing Order...
                        </>
                      ) : (
                        <>
                          <ChefHat className="h-4 w-4" /> Send Order to Kitchen
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: KITCHEN DISPLAY SYSTEM (KDS) */}
        <TabsContent value="kds" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Active Kitchen Orders</h3>
              <p className="text-xs text-slate-400 font-medium">Live queue of pending and in-preparation kitchen orders</p>
            </div>
            <Badge className="bg-rose-50 text-rose-600 font-black border-rose-100 px-3 py-1 text-xs">
              {pendingOrders.length} Pending
            </Badge>
          </div>

          {pendingOrders.length === 0 ? (
            <div className="p-16 bg-white rounded-3xl border border-slate-100 text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
              <h4 className="text-base font-black text-slate-900">All caught up!</h4>
              <p className="text-xs text-slate-400 font-medium">No pending orders waiting in the kitchen queue.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pendingOrders.map((order) => {
                return (
                  <Card key={order.id} className="rounded-3xl border-slate-100 shadow-md overflow-hidden bg-white flex flex-col justify-between">
                    <div>
                      <CardHeader className="bg-slate-900 text-white p-5 flex flex-row items-center justify-between">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-primary">#{order.id.slice(0, 6).toUpperCase()}</p>
                          <CardTitle className="text-base font-black text-white mt-0.5">
                            {order.tableNumber || (order.bookingId ? 'Room Service' : 'Direct Order')}
                          </CardTitle>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1 justify-end">
                            <Clock className="h-3 w-3" /> {format(new Date(order.createdAt), 'hh:mm a')}
                          </p>
                        </div>
                      </CardHeader>

                      <CardContent className="p-5 space-y-4">
                        <div className="space-y-2.5 divide-y divide-slate-50">
                          {order.OrderItem.map((item) => (
                            <div key={item.id} className="pt-2 flex items-center justify-between text-xs">
                              <span className="font-black text-slate-900">
                                <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 font-mono mr-2 text-primary font-black">
                                  {item.quantity}x
                                </span>
                                {item.Product?.name || 'Item'}
                              </span>
                              <span className="font-bold text-slate-400">₹{(item.price * item.quantity).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </div>

                    <div className="p-5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleUpdateStatus(order.id, 'CANCELLED')}
                        className="rounded-xl font-bold text-rose-600 hover:bg-rose-50 text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleUpdateStatus(order.id, 'COMPLETED')}
                        className="rounded-xl font-black bg-emerald-600 hover:bg-emerald-500 text-white text-xs gap-1.5 shadow-sm px-4"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Mark Completed
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Recently Completed Orders */}
          {completedOrders.length > 0 && (
            <div className="pt-8 space-y-4">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">Recently Completed Orders</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {completedOrders.slice(0, 6).map((order) => (
                  <div key={order.id} className="p-4 bg-white rounded-2xl border border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-black text-slate-900">
                        {order.tableNumber || (order.bookingId ? 'Room Service' : 'Order')}
                      </p>
                      <p className="text-[10px] text-slate-400 font-bold">{order.OrderItem.length} Items • {format(new Date(order.createdAt), 'hh:mm a')}</p>
                    </div>
                    <Badge className="bg-emerald-50 text-emerald-600 font-black border-none text-[10px]">
                      COMPLETED
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* TAB 3: MENU CATALOG */}
        <TabsContent value="menu" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Menu & Product Catalog</h3>
              <p className="text-xs text-slate-400 font-medium">Manage dishes, beverages, and pricing for this property</p>
            </div>
            <Button
              onClick={() => setIsNewProductOpen(true)}
              className="rounded-xl font-bold bg-primary text-white gap-2 shadow-sm"
            >
              <Plus className="h-4 w-4" /> Add Item
            </Button>
          </div>

          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-black uppercase tracking-widest text-[10px] bg-slate-50/50">
                  <th className="text-left p-4 pl-6">Item Name</th>
                  <th className="text-left p-4">Category</th>
                  <th className="text-right p-4">Price (₹)</th>
                  <th className="text-right p-4 pr-6">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 font-medium">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-400 font-bold">
                      No menu items registered yet.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 pl-6 font-black text-slate-900 text-sm">{p.name}</td>
                      <td className="p-4">
                        <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider bg-slate-50 text-slate-600 border-slate-200">
                          {p.category}
                        </Badge>
                      </td>
                      <td className="p-4 text-right font-black text-slate-900 text-sm">₹{p.price.toLocaleString()}</td>
                      <td className="p-4 pr-6 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl h-8 w-8"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* New Product Modal Dialog */}
      <Dialog open={isNewProductOpen} onOpenChange={setIsNewProductOpen}>
        <DialogContent className="rounded-3xl max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900">Add Menu Item</DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-400">
              Create a new dish or beverage for your property&apos;s POS catalog.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateProduct} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">Item Name *</Label>
              <Input
                required
                placeholder="e.g. Masala Dosa, Cold Coffee, Paneer Butter Masala"
                value={newProductName}
                onChange={(e) => setNewProductName(e.target.value)}
                className="rounded-xl h-11 text-xs font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">Category *</Label>
              <select
                value={newProductCategory}
                onChange={(e) => setNewProductCategory(e.target.value)}
                className="w-full h-11 px-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
              >
                <option value="Mains">Mains</option>
                <option value="Appetizers">Appetizers</option>
                <option value="Beverages">Beverages</option>
                <option value="Desserts">Desserts</option>
                <option value="Snacks">Snacks</option>
                <option value="Room Service">Room Service</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">Price (₹) *</Label>
              <Input
                required
                type="number"
                min="0"
                placeholder="e.g. 180"
                value={newProductPrice}
                onChange={(e) => setNewProductPrice(e.target.value)}
                className="rounded-xl h-11 text-xs font-semibold"
              />
            </div>

            <DialogFooter className="pt-4 flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsNewProductOpen(false)}
                className="rounded-xl font-bold text-slate-500"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isCreatingProduct}
                className="rounded-xl font-black bg-primary text-white"
              >
                {isCreatingProduct ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
