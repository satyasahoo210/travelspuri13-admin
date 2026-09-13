'use client';

import {
  BookingActivityChart,
  OccupancyBarChart,
  RevenueTrendChart,
  SourceDistribution
} from "@/components/dashboard/dashboard-charts";
import { useProperty } from "@/components/providers/property-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { gql, TypedDocumentNode } from "@apollo/client";
import { useApolloClient } from "@apollo/client/react";
import {
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfYear,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
  subYears
} from "date-fns";
import { motion } from "framer-motion";
import {
  Activity,
  BedDouble,
  Calendar,
  CreditCard,
  Filter,
  Loader2,
  Users
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type TimeRange = 'today' | 'last-week' | 'this-month' | 'last-month' | 'this-year' | 'last-year' | 'custom';

type Booking = {
  id: string;
  propertyId: string;
  guestId: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  createdAt: string | null;
  adults?: number | null;
  children?: number | null;
  discountAmount?: number | null;
  discountType?: string | null;
  totalAmount?: number | null;
  notes?: string | null;
  waiveLastDayCharge?: boolean | null;
  actualCheckOut?: string | null;
  BookingRoom?: {
    quantity: number;
  }[] | null;
  Guest?: {
    name: string;
  } | null;
};
type Payment = {
  id: string;
  bookingId: string;
  amount: number;
  createdAt: string | null;
  status: string;
};
type Room = {
  id: string;
  status: string;
  roomTypeId: string;
  RoomType?: {
    propertyId: string;
  } | null;
};

type ActivityItem = {
  id: string;
  title: string;
  type: string;
  staffName: string;
  createdAt: string;
};

type DashboardData = {
  bookings: Booking[];
  payments: Payment[];
  rooms: Room[];
  totalRooms: number;
  activities: ActivityItem[];
};

type GetDashboardData = {
  syncRooms: {
    data: Room[];
  }
  syncBillings: {
    data: Payment[];
  }
  syncBookings: {
    data: Booking[];
  }
  recentActivities: ActivityItem[];
}

const GET_DASHBOARD_DATA: TypedDocumentNode<GetDashboardData, { propertyId: string }> = gql`
  query GetDashboardData($propertyId: String!) {
    recentActivities(propertyId: $propertyId, limit: 5) {
      id
      title
      type
      staffName
      createdAt
    }
    syncRooms(propertyId: $propertyId, since: "0") {
      data {
        id
        status
        roomTypeId
        RoomType {
          id
          propertyId
        }
      }
    }
    syncBillings(propertyId: $propertyId, since: "0") {
      data {
        id
        bookingId
        amount
        createdAt
        status
      }
    }
    syncBookings(propertyId: $propertyId, since: "0") {
      data {
        id
        propertyId
        guestId
        status
        checkInDate
        checkOutDate
        createdAt
        adults
        children
        BookingRoom {
          id
          quantity
        }
        Guest {
          id
          name
        }
      }
    }
  }
`;

export default function DashboardPage() {
  const { currentProperty } = useProperty();
  const client = useApolloClient();
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<TimeRange>('today');
  const [customRange, setCustomRange] = useState({ from: format(subDays(new Date(), 30), 'yyyy-MM-dd'), to: format(new Date(), 'yyyy-MM-dd') });
  const [data, setData] = useState<DashboardData | null>(null);

  const dateInterval = useMemo(() => {
    const now = new Date();
    let start = startOfDay(now);
    let end = endOfDay(now);

    switch (range) {
      case 'today':
        start = startOfDay(now);
        end = endOfDay(now);
        break;
      case 'last-week':
        start = subDays(startOfDay(now), 7);
        end = endOfDay(now);
        break;
      case 'this-month':
        start = startOfMonth(now);
        end = endOfMonth(now);
        break;
      case 'last-month':
        start = startOfMonth(subMonths(now, 1));
        end = endOfMonth(subMonths(now, 1));
        break;
      case 'this-year':
        start = startOfYear(now);
        end = endOfYear(now);
        break;
      case 'last-year':
        start = startOfYear(subYears(now, 1));
        end = endOfYear(subYears(now, 1));
        break;
      case 'custom':
        try {
          start = startOfDay(parseISO(customRange.from));
          end = endOfDay(parseISO(customRange.to));
        } catch {
          start = startOfDay(now);
          end = endOfDay(now);
        }
        break;
    }
    return { start, end };
  }, [range, customRange]);

  const fetchData = useCallback(async (from?: Date) => {
    if (!currentProperty) return;
    setLoading(true);

    try {
      const { data: gqlData } = await client.query({
        query: GET_DASHBOARD_DATA,
        variables: { propertyId: currentProperty.id },
      });

      // Filter rooms for current property
      const rooms = gqlData?.syncRooms?.data || [];

      // Filter bookings for current property and where status !== 'CANCELLED'
      const allBookings = gqlData?.syncBookings?.data || [];
      const bookings = allBookings.filter(
        (b: any) => b.status !== 'CANCELLED'
      );

      // Filter payments for current property and since yearStart
      const yearStart = from ?? startOfYear(subYears(new Date(), 1));
      const allPayments = gqlData?.syncBillings?.data || [];

      const propertyBookingIds = new Set(
        allBookings.filter((b: any) => b.propertyId === currentProperty.id).map((b: any) => b.id)
      );

      const payments = allPayments.filter((p: any) => {
        const created = new Date(p.createdAt);
        return propertyBookingIds.has(p.bookingId) && created >= yearStart;
      });

      setData({
        bookings: bookings,
        payments: payments,
        rooms: rooms,
        totalRooms: rooms.length,
        activities: gqlData?.recentActivities || [],
      });
    } catch (error) {
      console.error('Dashboard Fetch Error:', error);
    } finally {
      setLoading(false);
    }
  }, [currentProperty, client]);

  useEffect(() => {
    if (!data) {
      fetchData();
    } else if (range === 'custom') {
      fetchData(startOfYear(dateInterval.start));
    }
  }, [fetchData, range, dateInterval.end, dateInterval.start]);

  const metrics = useMemo(() => {
    if (!data) return { totalRevenue: 0, totalBookings: 0, totalGuests: 0, occupancy: 0 };

    const intervalBookings = data.bookings.filter(b => {
      if (!b.createdAt) return false;
      const created = parseISO(b.createdAt);
      return created >= dateInterval.start && created <= dateInterval.end;
    });

    const intervalPayments = data.payments.filter(p => {
      if (!p.createdAt) return false;
      const created = parseISO(p.createdAt);
      return created >= dateInterval.start && created <= dateInterval.end;
    });

    const totalRevenue = intervalPayments.reduce((acc, p) => acc + Number(p.amount), 0);
    const totalBookings = intervalBookings.length;
    const totalGuests = intervalBookings.reduce((acc, b) => acc + (b.adults || 1) + (b.children || 0), 0);

    const days = eachDayOfInterval(dateInterval).length;
    const availableRoomNights = (data.totalRooms || 1) * days;
    const occupiedRoomNights = intervalBookings.reduce((acc, b) => {
      const bRooms = b.BookingRoom?.reduce((rAcc, r) => rAcc + (r.quantity || 1), 0) || 1;
      const bDays = Math.max(1, eachDayOfInterval({
        start: parseISO(b.checkInDate) < dateInterval.start ? dateInterval.start : parseISO(b.checkInDate),
        end: parseISO(b.checkOutDate) > dateInterval.end ? dateInterval.end : parseISO(b.checkOutDate),
      }).length);
      return acc + (bRooms * bDays);
    }, 0);

    const occupancy = Math.min(100, Math.max(0, (occupiedRoomNights / (availableRoomNights || 1)) * 100));

    return { totalRevenue, totalBookings, totalGuests, occupancy };
  }, [data, dateInterval]);

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] space-y-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Loading Live Insights...</p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 space-y-10 max-w-400 mx-auto min-h-screen">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">Live PMS Overview</p>
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
            {currentProperty?.name || "Operations Dashboard"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select value={range} onValueChange={(val: TimeRange | null) => val && setRange(val)}>
            <SelectTrigger className="w-42.5 bg-white border-slate-200 rounded-2xl shadow-sm text-xs font-black uppercase tracking-wider h-11">
              <Filter className="h-3.5 w-3.5 mr-2 text-slate-400" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-2xl border-slate-100 shadow-xl font-bold">
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="last-week">Last 7 Days</SelectItem>
              <SelectItem value="this-month">This Month</SelectItem>
              <SelectItem value="last-month">Last Month</SelectItem>
              <SelectItem value="this-year">This Year</SelectItem>
              <SelectItem value="last-year">Last Year</SelectItem>
              <SelectItem value="custom">Custom Range</SelectItem>
            </SelectContent>
          </Select>

          {range === 'custom' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-2 bg-white p-1 rounded-2xl border border-slate-200 shadow-sm"
            >
              <Input
                type="date"
                value={customRange.from}
                onChange={(e) => setCustomRange(prev => ({ ...prev, from: e.target.value }))}
                className="h-9 w-32.5 text-[10px] font-black uppercase rounded-xl border-slate-200"
              />
              <span className="text-slate-400 font-bold text-[10px] uppercase">to</span>
              <Input
                type="date"
                value={customRange.to}
                onChange={(e) => setCustomRange(prev => ({ ...prev, to: e.target.value }))}
                className="h-9 w-32.5 text-[10px] font-black uppercase rounded-xl border-slate-200"
              />
            </motion.div>
          )}

          <div className="hidden sm:flex items-center bg-white px-4 py-2.5 rounded-2xl border border-slate-200 shadow-sm gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-600">
              {format(dateInterval.start, 'MMM dd')} - {format(dateInterval.end, 'MMM dd, yyyy')}
            </p>
          </div>
        </div>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          {
            label: 'Total Revenue',
            value: `₹${metrics.totalRevenue.toLocaleString()}`,
            sub: 'Collected payments',
            icon: CreditCard,
            color: 'bg-emerald-500',
            href: '/payments'
          },
          {
            label: 'Total Bookings',
            value: metrics.totalBookings.toString(),
            sub: 'New reservations',
            icon: Calendar,
            color: 'bg-blue-500',
            href: '/bookings'
          },
          {
            label: 'Total Guests',
            value: metrics.totalGuests.toString(),
            sub: 'Expected arrivals',
            icon: Users,
            color: 'bg-violet-500',
            href: '/bookings'
          },
          {
            label: 'Room Occupancy',
            value: `${Math.round(metrics.occupancy)}%`,
            sub: 'Inventory utilized',
            icon: BedDouble,
            color: 'bg-amber-500',
            href: '/inventory'
          },
        ].map((item, i) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            whileHover={{ y: -5 }}
          >
            <Link href={item.href}>
              <Card className="border-none shadow-xl hover:shadow-2xl transition-all rounded-[2rem] overflow-hidden bg-white">
                <CardContent className="p-7">
                  <div className="flex justify-between items-start">
                    <div className={cn("p-3 rounded-2xl text-white shadow-lg", item.color)}>
                      <item.icon className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-6">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">{item.label}</p>
                    <h3 className="text-2xl font-black text-slate-900 tracking-tight">{item.value}</h3>
                    <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider">{item.sub}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>

      {/* Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
        <div className="lg:col-span-2 gap-8 flex flex-col">
          <RevenueTrendChart payments={data?.payments || []} />
          <BookingActivityChart bookings={data?.bookings || []} />
        </div>
        <div className="flex flex-col gap-8">
          <div className="flex-1 min-h-0 flex flex-col">
            <SourceDistribution bookings={data?.bookings || []} />
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            <OccupancyBarChart bookings={data?.bookings || []} totalRooms={data?.totalRooms || 0} />
          </div>
        </div>
      </div>

      {/* Live Operational Activity & Audit Trail */}
      <div className="grid grid-cols-1 gap-8">
        <div className="bg-white rounded-[2rem] shadow-xl p-8 border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">Recent Activity Feed</h2>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Live hotel operational audit trail</p>
              </div>
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-full border border-emerald-100">
              Realtime Sync Active
            </span>
          </div>

          {!data?.activities || data.activities.length === 0 ? (
            <div className="text-center py-10 text-slate-400 font-bold text-sm">
              No recent operational activities recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.activities.map((act) => (
                <div key={act.id} className="py-4 flex items-center justify-between hover:bg-slate-50/60 px-3 rounded-xl transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      act.type === 'checkin' ? "bg-emerald-500" :
                        act.type === 'payment' ? "bg-blue-500" :
                          act.type === 'clean' ? "bg-cyan-500" :
                            act.type === 'dirty' ? "bg-amber-500" :
                              act.type === 'maintenance' ? "bg-red-500" : "bg-purple-500"
                    )} />
                    <div>
                      <p className="text-sm font-bold text-slate-800">{act.title}</p>
                      <p className="text-xs text-slate-400 font-medium">Logged by <span className="font-semibold text-slate-600">{act.staffName || 'System'}</span></p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      {act.createdAt ? format(parseISO(act.createdAt), 'MMM dd, hh:mm a') : 'Just now'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
