'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { generateInvoicePDF } from '@/lib/finance/invoice-pdf';
import { cn } from '@/lib/utils';
import { gql, TypedDocumentNode } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { differenceInCalendarDays, format } from 'date-fns';
import { ArrowLeft, CreditCard, Download, Globe, Hotel, Loader2, Mail, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

// GraphQL Response Interfaces
interface GuestType {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  companyName?: string | null;
  grNumber?: string | null;
  address?: string | null;
}

interface PropertyType {
  id: string;
  name: string;
  address?: string | null;
  timezone?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  settings?: string | null;
  taxPercentage?: number | null;
  logoUrl?: string | null;
  phone?: string | null;
  email?: string | null;
}

interface RoomTypeType {
  id: string;
  name: string;
  defaultPrice?: number | null;
}

interface RoomType {
  id: string;
  roomNumber: string;
}

interface BookingRoomType {
  id: string;
  bookingId: string;
  roomId?: string | null;
  roomTypeId?: string | null;
  priceOverride?: number | null;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  Room?: RoomType | null;
  RoomType?: RoomTypeType | null;
}

interface ServiceType {
  id: string;
  name: string;
  price?: number | null;
}

interface BookingServiceType {
  id: string;
  bookingId: string;
  serviceId: string;
  quantity?: number | null;
  totalPrice?: number | null;
  Service?: ServiceType | null;
}

interface PaymentType {
  id: string;
  bookingId: string;
  tenantId: string;
  amount: number;
  method: string;
  status: string;
  createdAt: string;
  notes?: string | null;
}

interface BillingType {
  id: string;
  bookingId: string;
  tenantId: string;
  totalAmount: number;
  taxAmount: number;
  paymentStatus: string;
  currency?: string | null;
}

interface BookingDetails {
  id: string;
  checkInDate: string;
  checkOutDate: string;
  status: string;
  source?: string | null;
  totalAmount?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  adults?: number | null;
  children?: number | null;
  discountAmount?: number | null;
  discountType?: string | null;
  notes?: string | null;
  waiveLastDayCharge?: boolean | null;
  actualCheckOut?: string | null;
  Guest?: GuestType | null;
  Property?: PropertyType | null;
  BookingRoom?: BookingRoomType[] | null;
  BookingService?: BookingServiceType[] | null;
  Payment?: PaymentType[] | null;
  Billing?: BillingType | null;
}

interface FolioRoomChargeType {
  bookingRoomId: string;
  roomNumber?: string | null;
  roomTypeName: string;
  pricePerNight: number;
  nights: number;
  totalPrice: number;
}

interface FolioServiceChargeType {
  bookingServiceId: string;
  serviceName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface FolioPaymentItemType {
  paymentId: string;
  amount: number;
  method: string;
  status?: string | null;
  createdAt?: string | null;
}

interface BookingFolioType {
  bookingId: string;
  nights: number;
  roomTotal: number;
  serviceTotal: number;
  subtotal: number;
  discountAmount: number;
  discountType?: string | null;
  discountTotal: number;
  taxPercentage: number;
  taxAmount: number;
  grandTotal: number;
  totalPaid: number;
  balanceDue: number;
  currency: string;
  roomCharges: FolioRoomChargeType[];
  serviceCharges: FolioServiceChargeType[];
  payments: FolioPaymentItemType[];
}

interface GetInvoiceDetailsResponse {
  booking: BookingDetails;
  bookingFolio?: BookingFolioType | null;
}

interface GetInvoiceDetailsVariables {
  id: string;
}

const GET_INVOICE_DETAILS: TypedDocumentNode<GetInvoiceDetailsResponse, GetInvoiceDetailsVariables> = gql`
  query GetInvoiceDetails($id: ID!) {
    booking(id: $id) {
      id
      checkInDate
      checkOutDate
      status
      source
      totalAmount
      createdAt
      updatedAt
      adults
      children
      discountAmount
      discountType
      notes
      waiveLastDayCharge
      actualCheckOut
      Guest {
        id
        name
        phone
        email
        gstin
        companyName
        grNumber
        address
      }
      Property {
        id
        name
        address
        timezone
        checkInTime
        checkOutTime
        settings
        taxPercentage
        logoUrl
        phone
        email
      }
      BookingRoom {
        id
        bookingId
        roomId
        roomTypeId
        priceOverride
        status
        checkInDate
        checkOutDate
        Room {
          id
          roomNumber
        }
        RoomType {
          id
          name
          defaultPrice
        }
      }
      BookingService {
        id
        bookingId
        serviceId
        quantity
        totalPrice
        Service {
          id
          name
          price
        }
      }
      Payment {
        id
        bookingId
        tenantId
        amount
        method
        status
        createdAt
        notes
      }
      Billing {
        id
        bookingId
        tenantId
        totalAmount
        taxAmount
        paymentStatus
        currency
      }
    }
    bookingFolio(bookingId: $id) {
      bookingId
      nights
      roomTotal
      serviceTotal
      subtotal
      discountAmount
      discountType
      discountTotal
      taxPercentage
      taxAmount
      grandTotal
      totalPaid
      balanceDue
      currency
      roomCharges {
        bookingRoomId
        roomNumber
        roomTypeName
        pricePerNight
        nights
        totalPrice
      }
      serviceCharges {
        bookingServiceId
        serviceName
        quantity
        unitPrice
        totalPrice
      }
      payments {
        paymentId
        amount
        method
        status
        createdAt
      }
    }
  }
`;

export default function InvoicePage() {
  const params = useParams();
  const bookingId = params.id as string;

  const [isDownloading, setIsDownloading] = useState(false);

  const { data: queryData, loading } = useQuery(GET_INVOICE_DETAILS, {
    variables: { id: bookingId },
    skip: !bookingId,
  });

  if (loading || !queryData || !queryData.booking) return (
    <div className="flex flex-col items-center justify-center h-screen space-y-4">
      <Loader2 className="h-8 w-8 text-primary animate-spin" />
      <div className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Generating Invoice...</div>
    </div>
  );

  const booking = queryData.booking;
  const folio = queryData.bookingFolio;
  const guest = booking.Guest;
  const property = booking.Property;

  const settings = (() => {
    if (!property?.settings) return {};
    try {
      return typeof property.settings === 'string'
        ? JSON.parse(property.settings)
        : property.settings;
    } catch {
      return {};
    }
  })();

  const roomCharges = booking.BookingRoom || [];
  const serviceCharges = booking.BookingService || [];
  const payments = booking.Payment || [];

  // Use backend single-source-of-truth folio calculation, with fallback to legacy client calc
  const totals = folio ? {
    nights: folio.nights,
    roomTotal: folio.roomTotal,
    serviceTotal: folio.serviceTotal,
    subtotal: folio.subtotal,
    discount: folio.discountTotal,
    tax: folio.taxAmount,
    total: folio.grandTotal,
    totalPaid: folio.totalPaid,
    balance: folio.balanceDue,
  } : (() => {
    const checkInDate = new Date(booking.checkInDate);
    const checkOutDate = new Date(booking.checkOutDate);

    let nights = differenceInCalendarDays(checkOutDate, checkInDate);
    const checkOutTimeStr = format(checkOutDate, 'HH:mm:ss');
    const propCheckOutTime = settings?.checkoutTime
      ? `${settings.checkoutTime}:00`
      : (property?.checkOutTime || '07:00:00');

    if (checkOutTimeStr > propCheckOutTime) nights += 1;
    if (booking.waiveLastDayCharge) nights -= 1;
    nights = Math.max(1, nights);

    const roomSubtotal = roomCharges.reduce(
      (sum, item) => sum + (Number(item.priceOverride) || Number(item.RoomType?.defaultPrice) || 0),
      0
    );
    const totalRoomCharges = roomSubtotal * nights;
    const serviceSubtotal = serviceCharges.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0);
    const subtotal = totalRoomCharges + serviceSubtotal;

    const discountAmount = booking.discountType === 'PERCENTAGE'
      ? subtotal * (Number(booking.discountAmount || 0) / 100)
      : Number(booking.discountAmount || 0);

    const taxRate = (settings?.taxAmount ?? property?.taxPercentage ?? 0) / 100;
    const tax = (subtotal - discountAmount) * taxRate;
    const grandTotal = subtotal - discountAmount + tax;

    const totalPaid = payments.reduce((sum, p) => {
      if (p.status === 'REFUNDED') {
        return sum - Number(p.amount);
      }
      return sum + Number(p.amount);
    }, 0);

    return {
      nights,
      roomTotal: totalRoomCharges,
      serviceTotal: serviceSubtotal,
      subtotal,
      discount: discountAmount,
      tax,
      total: grandTotal,
      totalPaid,
      balance: Math.max(0, grandTotal - totalPaid)
    };
  })();

  const handleDownload = async () => {
    if (!property) return;
    try {
      setIsDownloading(true);
      await generateInvoicePDF(
        booking as any,
        roomCharges as any,
        serviceCharges as any,
        property as any,
        payments as any,
        {
          nights: totals.nights,
          roomTotal: totals.roomTotal,
          serviceTotal: totals.serviceTotal,
          subtotal: totals.subtotal,
          discount: totals.discount,
          tax: totals.tax,
          total: totals.total,
          totalPaid: totals.totalPaid,
          balance: totals.balance,
          showTax: settings?.defaultTaxEnabled !== false,
        },
        'download'
      );
    } catch (err) {
      console.error('Invoice download failed:', err);
      alert('Failed to download invoice');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-secondary/20 p-4 md:p-8 print:p-0 print:bg-white">
      {/* Action Bar - Hidden on print */}
      <div className="max-w-4xl mx-auto mb-8 flex justify-between items-center print:hidden">
        <Link href={`/bookings`}>
          <Button variant="ghost" className="gap-2 font-bold text-muted-foreground hover:bg-white/50 rounded-xl">
            <ArrowLeft className="h-4 w-4" /> Back to Booking
          </Button>
        </Link>
        <div className="flex gap-3">
          <Button className="gap-2 font-bold rounded-xl shadow-lg bg-slate-900" onClick={handleDownload} disabled={isDownloading}>
            {isDownloading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Downloading...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" /> Download PDF
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Invoice Document */}
      <div className="max-w-4xl mx-auto bg-white shadow-2xl rounded-[2.5rem] overflow-hidden print:shadow-none print:rounded-none" id="invoice-content">
        {/* Header Block */}
        <div className="bg-slate-900 text-white p-8 md:p-12 flex flex-col md:flex-row justify-between gap-8 relative">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full -mr-32 -mt-32 blur-3xl" />
          <div className="space-y-4 relative z-10">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-primary rounded-2xl shadow-lg shadow-primary/20">
                <Hotel className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-2xl font-black uppercase tracking-tight">{property?.name}</h1>
            </div>
            <div className="space-y-1 text-sm opacity-70 font-medium">
              {property?.address && <p className="flex items-center gap-2"><MapPin className="h-3 w-3" /> {property.address}</p>}
              {settings?.phone && <p className="flex items-center gap-2"><Phone className="h-3 w-3" /> {settings.phone}</p>}
              {settings?.email && <p className="flex items-center gap-2"><Mail className="h-3 w-3" /> {settings.email}</p>}
              {settings?.website && <p className="flex items-center gap-2"><Globe className="h-3 w-3" /> {settings.website}</p>}
            </div>
          </div>
          <div className="text-right flex flex-col justify-between items-end relative z-10">
            <div className="space-y-1">
              <h2 className="text-5xl font-black text-white/20">INVOICE</h2>
              <p className="text-sm font-black tracking-widest text-primary">#{bookingId.slice(0, 8).toUpperCase()}</p>
            </div>
            <div className="space-y-1 mt-4 md:mt-0">
              <p className="text-[10px] uppercase font-bold tracking-widest opacity-60 text-right">Date of Issue</p>
              <p className="text-lg font-black">{format(new Date(), 'dd MMMM yyyy')}</p>
            </div>
          </div>
        </div>

        {/* Client & Stay Info */}
        <div className="p-8 md:p-12 grid grid-cols-1 md:grid-cols-2 gap-12 border-b">
          <div className="space-y-4">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Billed To</h4>
            <div className="space-y-1">
              <p className="text-2xl font-black text-slate-900">{guest?.name}</p>
              {guest?.companyName && (
                <div className="mt-2 p-3 bg-secondary/30 rounded-xl inline-block border border-gray-100">
                  <p className="font-bold text-primary text-sm">{guest.companyName}</p>
                  <p className="text-[10px] text-muted-foreground font-mono mt-0.5">GSTIN: {guest.gstin}</p>
                </div>
              )}
              <div className="pt-2">
                <p className="text-sm text-muted-foreground font-medium">{guest?.phone}</p>
                <p className="text-sm text-muted-foreground font-medium">{guest?.email}</p>
              </div>
            </div>
          </div>
          <div className="space-y-4 md:text-right">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 md:justify-end">Stay Details</h4>
            <div className="space-y-3">
              <div className="flex justify-between md:justify-end gap-6 text-sm">
                <span className="text-muted-foreground font-medium">Check-in</span>
                <span className="font-black text-slate-900">{format(new Date(booking.checkInDate), 'dd MMM yyyy, hh:mm a')}</span>
              </div>
              <div className="flex justify-between md:justify-end gap-6 text-sm">
                <span className="text-muted-foreground font-medium">Check-out</span>
                <span className="font-black text-slate-900">{format(new Date(booking.checkOutDate), 'dd MMM yyyy, hh:mm a')}</span>
              </div>
              <div className="flex justify-between md:justify-end gap-6 text-sm pt-2">
                <span className="text-muted-foreground font-medium">Status</span>
                <Badge className={cn(
                  "rounded-lg h-6 px-3 font-black uppercase text-[9px] border-none",
                  booking.status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-600' :
                    booking.status === 'CHECKED_IN' ? 'bg-blue-50 text-blue-600' :
                      'bg-slate-100 text-slate-600'
                )}>
                  {booking.status}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="p-8 md:p-12">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground border-b-2 border-slate-100">
                <th className="text-left pb-6 font-black uppercase tracking-widest text-[10px]">Item Description</th>
                <th className="text-right pb-6 font-black uppercase tracking-widest text-[10px]">Qty</th>
                <th className="text-right pb-6 font-black uppercase tracking-widest text-[10px]">Price</th>
                <th className="text-right pb-6 font-black uppercase tracking-widest text-[10px]">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              <tr className="group hover:bg-slate-50/50">
                <td className="py-6">
                  <p className="font-black text-slate-900 text-base">Accommodation</p>
                  <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-tight mt-0.5">
                    {totals.nights} Night(s) Stay • {roomCharges.length} Room(s)
                  </p>
                </td>
                <td className="py-6 text-right font-black text-slate-600">1</td>
                <td className="py-6 text-right font-black text-slate-600">₹{totals.roomTotal.toLocaleString()}</td>
                <td className="py-6 text-right font-black text-slate-900">₹{totals.roomTotal.toLocaleString()}</td>
              </tr>
              {serviceCharges.map((item) => (
                <tr key={item.id} className="group hover:bg-slate-50/50">
                  <td className="py-6">
                    <p className="font-black text-slate-900 text-base">{item.Service?.name || 'Service Charge'}</p>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-tight mt-0.5">
                      Service / Amenities
                    </p>
                  </td>
                  <td className="py-6 text-right font-black text-slate-600">{item.quantity || 1}</td>
                  <td className="py-6 text-right font-black text-slate-600">₹{Number(item.Service?.price || 0).toLocaleString()}</td>
                  <td className="py-6 text-right font-black text-slate-900">₹{Number(item.totalPrice || 0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals Section */}
          <div className="mt-12 flex justify-end">
            <div className="w-full md:w-80 space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Subtotal</span>
                <span className="font-black text-slate-900">₹{totals.subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Discount</span>
                <span className="font-black text-emerald-600">- ₹{totals.discount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Tax / GST</span>
                <span className="font-black text-slate-900">₹{totals.tax.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center py-6 border-y-2 border-slate-100">
                <span className="font-black text-xl uppercase tracking-tighter text-slate-900">Grand Total</span>
                <span className="text-3xl font-black text-primary">₹{totals.total.toLocaleString()}</span>
              </div>
              {totals.totalPaid > 0 && (
                <div className="flex justify-between text-xs py-1 font-black text-emerald-600 uppercase tracking-widest">
                  <span>Payments Received</span>
                  <span>- ₹{totals.totalPaid.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between items-center py-5 bg-slate-900 text-white rounded-3xl px-6 mt-6 shadow-xl shadow-slate-900/20">
                <span className="font-black text-[10px] uppercase tracking-[0.2em] opacity-60">Balance Due</span>
                <span className="text-2xl font-black">₹{totals.balance.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Payment History Section */}
          {payments.length > 0 && (
            <div className="mt-12 space-y-6">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Payment Transaction History</h4>
              <div className="space-y-3">
                {payments.map((p) => (
                  <div key={p.id} className="flex justify-between items-center p-5 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center">
                        <CreditCard className="h-5 w-5 text-slate-400" />
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-900">{p.method}</p>
                        <p className="text-[10px] font-bold text-slate-400">{format(new Date(p.createdAt ?? ''), 'dd MMM yyyy, hh:mm a')}</p>
                      </div>
                    </div>
                    <p className="font-black text-emerald-600">₹{Number(p.amount).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer / Terms */}
        <div className="p-12 bg-slate-50 flex flex-col md:flex-row justify-between gap-12 items-center text-center md:text-left">
          <div className="space-y-2 max-w-sm">
            <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Payment Policy</h5>
            <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
              This is a computer-generated invoice. No signature required. Please verify all items before checkout. For billing disputes, contact support@travelspuri13.com within 7 days.
            </p>
          </div>
          <div className="flex items-center gap-6 p-6 bg-white rounded-[2rem] shadow-sm border border-slate-100">
            <div className="h-14 w-14 rounded-2xl bg-primary flex items-center justify-center font-black text-white text-xl shadow-lg shadow-primary/20 rotate-3">
              13
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-400">Official Partner</p>
              <p className="text-sm font-black text-slate-900">Travels Puri 13</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
