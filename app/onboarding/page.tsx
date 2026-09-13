'use client';

import { useAuth } from '@/components/providers/auth-provider';
import { useProperty } from '@/components/providers/property-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { gql, TypedDocumentNode } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  CheckCircle2,
  Clock,
  DoorOpen,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Percent,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface CreatePropertyData {
  createProperty: {
    id: string;
    name: string;
    address: string;
    timezone: string;
    tenantId: string;
    taxPercentage?: number | null;
    checkInTime?: string | null;
    checkOutTime?: string | null;
  };
}

interface CreatePropertyVariables {
  input: {
    name: string;
    address: string;
    phone?: string;
    email?: string;
    timezone: string;
    taxPercentage?: number;
    tenantId: string;
    settings?: string;
  };
}

interface CreateRoomTypeData {
  createRoomType: {
    id: string;
    name: string;
    capacity: number;
    defaultPrice?: number | null;
    propertyId: string;
  };
}

interface CreateRoomTypeVariables {
  input: {
    name: string;
    capacity: number;
    defaultPrice: number;
    propertyId: string;
  };
}

interface CreateRoomData {
  createRoom: {
    id: string;
    roomNumber: string;
    roomTypeId: string;
    status: string;
    housekeepingStatus: string;
  };
}

interface CreateRoomVariables {
  input: {
    roomNumber: string;
    roomTypeId: string;
  };
}

const CREATE_PROPERTY_MUTATION: TypedDocumentNode<CreatePropertyData, CreatePropertyVariables> = gql`
  mutation CreatePropertyOnboarding($input: CreatePropertyInput!) {
    createProperty(input: $input) {
      id
      name
      address
      timezone
      tenantId
      taxPercentage
      checkInTime
      checkOutTime
    }
  }
`;

const CREATE_ROOM_TYPE_MUTATION: TypedDocumentNode<CreateRoomTypeData, CreateRoomTypeVariables> = gql`
  mutation CreateRoomTypeOnboarding($input: CreateRoomTypeInput!) {
    createRoomType(input: $input) {
      id
      name
      capacity
      defaultPrice
      propertyId
    }
  }
`;

const CREATE_ROOM_MUTATION: TypedDocumentNode<CreateRoomData, CreateRoomVariables> = gql`
  mutation CreateRoomOnboarding($input: CreateRoomInput!) {
    createRoom(input: $input) {
      id
      roomNumber
      roomTypeId
      status
      housekeepingStatus
    }
  }
`;

interface RoomTypeDraft {
  id: string;
  name: string;
  capacity: number;
  defaultPrice: number;
  roomNumbersText: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { setProperty, refetchProperties } = useProperty();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 1: Property Profile
  const [propertyData, setPropertyData] = useState({
    name: '',
    address: '',
    phone: '',
    email: user?.email || '',
    timezone: 'Asia/Kolkata',
    checkInTime: '12:00',
    checkOutTime: '11:00',
    taxPercentage: 12,
  });

  // Step 2 & 3: Room Types & Physical Rooms
  const [roomTypes, setRoomTypes] = useState<RoomTypeDraft[]>([
    {
      id: '1',
      name: 'Deluxe AC Room',
      capacity: 2,
      defaultPrice: 2500,
      roomNumbersText: '101, 102, 103, 104',
    },
    {
      id: '2',
      name: 'Executive Suite',
      capacity: 3,
      defaultPrice: 4200,
      roomNumbersText: '201, 202',
    },
  ]);

  const [createProperty] = useMutation(CREATE_PROPERTY_MUTATION);
  const [createRoomType] = useMutation(CREATE_ROOM_TYPE_MUTATION);
  const [createRoom] = useMutation(CREATE_ROOM_MUTATION);

  const addRoomType = () => {
    const newId = String(Date.now());
    setRoomTypes([
      ...roomTypes,
      {
        id: newId,
        name: `Room Category ${roomTypes.length + 1}`,
        capacity: 2,
        defaultPrice: 2000,
        roomNumbersText: '',
      },
    ]);
  };

  const updateRoomType = (id: string, field: keyof RoomTypeDraft, value: any) => {
    setRoomTypes(
      roomTypes.map((rt) => (rt.id === id ? { ...rt, [field]: value } : rt))
    );
  };

  const removeRoomType = (id: string) => {
    if (roomTypes.length <= 1) return;
    setRoomTypes(roomTypes.filter((rt) => rt.id !== id));
  };

  const parseRoomNumbers = (text: string): string[] => {
    return text
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  };

  const getTotalRoomsCount = () => {
    return roomTypes.reduce((acc, rt) => acc + parseRoomNumbers(rt.roomNumbersText).length, 0);
  };

  const handleNext = () => {
    setErrorMessage(null);
    if (currentStep === 1) {
      if (!propertyData.name.trim() || !propertyData.address.trim()) {
        setErrorMessage('Property Name and Address are required.');
        return;
      }
    } else if (currentStep === 2) {
      const invalidType = roomTypes.find((rt) => !rt.name.trim() || rt.defaultPrice < 0);
      if (invalidType) {
        setErrorMessage('All room types must have a valid name and positive price.');
        return;
      }
    } else if (currentStep === 3) {
      const emptyRooms = roomTypes.some((rt) => parseRoomNumbers(rt.roomNumbersText).length === 0);
      if (emptyRooms) {
        setErrorMessage('Please provide at least one room number for each room category.');
        return;
      }
    }
    setCurrentStep((prev) => (prev < 4 ? ((prev + 1) as any) : prev));
  };

  const handlePrev = () => {
    setErrorMessage(null);
    setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as any) : prev));
  };

  const handleLaunch = async () => {
    if (!user?.tenantId) {
      setErrorMessage('User tenant context not found. Please log in again.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // 1. Create Property
      const propertyRes = await createProperty({
        variables: {
          input: {
            name: propertyData.name.trim(),
            address: propertyData.address.trim(),
            phone: propertyData.phone.trim() || undefined,
            email: propertyData.email.trim() || undefined,
            timezone: propertyData.timezone,
            taxPercentage: Number(propertyData.taxPercentage) || 0,
            tenantId: user.tenantId,
            settings: JSON.stringify({
              checkInTime: propertyData.checkInTime,
              checkoutTime: propertyData.checkOutTime,
              taxAmount: Number(propertyData.taxPercentage) || 0,
            }),
          },
        },
      });

      const createdProperty = propertyRes.data?.createProperty;
      if (!createdProperty?.id) {
        throw new Error('Failed to create property profile.');
      }

      const propertyId = createdProperty.id;

      // 2. Create Room Types & Rooms in Sequence
      for (const rt of roomTypes) {
        const rtRes = await createRoomType({
          variables: {
            input: {
              name: rt.name.trim(),
              capacity: Number(rt.capacity) || 2,
              defaultPrice: Number(rt.defaultPrice) || 0,
              propertyId,
            },
          },
        });

        const createdRoomTypeId = rtRes.data?.createRoomType?.id;
        if (!createdRoomTypeId) continue;

        const numbers = parseRoomNumbers(rt.roomNumbersText);
        for (const num of numbers) {
          await createRoom({
            variables: {
              input: {
                roomNumber: num,
                roomTypeId: createdRoomTypeId,
              },
            },
          });
        }
      }

      // 3. Refresh Property Context and Select New Property
      await refetchProperties();
      setProperty(propertyId);

      // 4. Redirect to Dashboard
      router.push('/dashboard');
    } catch (err: any) {
      console.error('Onboarding failed:', err);
      setErrorMessage(err.message || 'An error occurred during onboarding setup.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const steps = [
    { number: 1, title: 'Property Details', icon: Building2 },
    { number: 2, title: 'Room Categories', icon: Layers },
    { number: 3, title: 'Room Inventory', icon: DoorOpen },
    { number: 4, title: 'Review & Launch', icon: Sparkles },
  ];

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900 flex flex-col justify-between p-4 md:p-12 relative overflow-hidden">
      {/* Background Decorative Glows */}
      <div className="absolute top-[-10%] left-[-10%] size-125 bg-primary/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] size-125 bg-blue-600/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Header */}
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-primary flex items-center justify-center font-black text-white shadow-lg shadow-primary/25">
            P
          </div>
          <div>
            <h2 className="text-base font-black uppercase tracking-wider text-slate-900">TravelsPuri PMS</h2>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Hotel Setup Wizard</p>
          </div>
        </div>
        <Badge variant="outline" className="border-slate-200 bg-white text-slate-700 font-bold px-3 py-1 text-xs shadow-xs">
          Step {currentStep} of 4
        </Badge>
      </header>

      {/* Stepper Navigation */}
      <div className="max-w-4xl mx-auto w-full my-8 z-10">
        <div className="grid grid-cols-4 gap-2 md:gap-4">
          {steps.map((step) => {
            const Icon = step.icon;
            const isCompleted = currentStep > step.number;
            const isCurrent = currentStep === step.number;
            return (
              <div
                key={step.number}
                className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${isCurrent
                    ? 'border-primary/40 bg-primary/5 text-primary shadow-sm'
                    : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-400 shadow-xs'
                  }`}
              >
                <div
                  className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 font-black text-xs ${isCurrent
                      ? 'bg-primary text-white shadow-sm'
                      : isCompleted
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                >
                  {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                <div className="hidden sm:block">
                  <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">Step {step.number}</p>
                  <p className="text-xs font-black truncate">{step.title}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="max-w-4xl mx-auto w-full my-auto z-10">
        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-3 animate-in fade-in">
            <div className="h-2 w-2 rounded-full bg-rose-500 shrink-0" />
            {errorMessage}
          </div>
        )}

        <Card className="bg-white border-slate-200 shadow-xl rounded-4xl overflow-hidden">
          {/* STEP 1: PROPERTY PROFILE */}
          {currentStep === 1 && (
            <div>
              <CardHeader className="p-8 pb-4">
                <CardTitle className="text-2xl font-black text-slate-900 flex items-center gap-3">
                  <Building2 className="h-6 w-6 text-primary" /> Property Information
                </CardTitle>
                <CardDescription className="text-slate-500 font-medium text-sm">
                  Enter your property profile, location, and standard operating policies.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2 md:col-span-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Property / Hotel Name *</Label>
                    <Input
                      placeholder="e.g. Grand Puri Palace Resort"
                      value={propertyData.name}
                      onChange={(e) => setPropertyData({ ...propertyData, name: e.target.value })}
                      className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 rounded-xl h-12 text-sm focus-visible:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Address & Location *</Label>
                    <Input
                      placeholder="e.g. VIP Road, Marine Drive, Puri, Odisha - 752001"
                      value={propertyData.address}
                      onChange={(e) => setPropertyData({ ...propertyData, address: e.target.value })}
                      className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 rounded-xl h-12 text-sm focus-visible:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Contact Phone</Label>
                    <Input
                      placeholder="e.g. +91 9876543210"
                      value={propertyData.phone}
                      onChange={(e) => setPropertyData({ ...propertyData, phone: e.target.value })}
                      className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 rounded-xl h-12 text-sm focus-visible:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Reservation Email</Label>
                    <Input
                      placeholder="e.g. reservations@grandpuri.com"
                      value={propertyData.email}
                      onChange={(e) => setPropertyData({ ...propertyData, email: e.target.value })}
                      className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 rounded-xl h-12 text-sm focus-visible:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Check-In Time</Label>
                    <Input
                      type="time"
                      value={propertyData.checkInTime}
                      onChange={(e) => setPropertyData({ ...propertyData, checkInTime: e.target.value })}
                      className="bg-white border-slate-200 text-slate-900 rounded-xl h-12 text-sm focus-visible:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Check-Out Cutoff Time</Label>
                    <Input
                      type="time"
                      value={propertyData.checkOutTime}
                      onChange={(e) => setPropertyData({ ...propertyData, checkOutTime: e.target.value })}
                      className="bg-white border-slate-200 text-slate-900 rounded-xl h-12 text-sm focus-visible:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Default Tax / GST (%)</Label>
                    <Input
                      type="number"
                      value={propertyData.taxPercentage}
                      onChange={(e) => setPropertyData({ ...propertyData, taxPercentage: Number(e.target.value) })}
                      className="bg-white border-slate-200 text-slate-900 rounded-xl h-12 text-sm focus-visible:ring-primary/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">Timezone</Label>
                    <Input
                      disabled
                      value={propertyData.timezone}
                      className="bg-slate-100 border-slate-200 text-slate-500 rounded-xl h-12 text-sm"
                    />
                  </div>
                </div>
              </CardContent>
            </div>
          )}

          {/* STEP 2: ROOM TYPES & PRICING */}
          {currentStep === 2 && (
            <div>
              <CardHeader className="p-8 pb-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-2xl font-black text-slate-900 flex items-center gap-3">
                    <Layers className="h-6 w-6 text-primary" /> Room Categories & Pricing
                  </CardTitle>
                  <CardDescription className="text-slate-500 font-medium text-sm">
                    Define the types of rooms available in your property along with base rates.
                  </CardDescription>
                </div>
                <Button
                  onClick={addRoomType}
                  className="rounded-xl font-bold bg-primary hover:bg-primary/90 text-white gap-2 shadow-sm"
                >
                  <Plus className="h-4 w-4" /> Add Category
                </Button>
              </CardHeader>
              <CardContent className="p-8 space-y-4">
                {roomTypes.map((rt) => (
                  <div
                    key={rt.id}
                    className="p-6 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
                  >
                    <div className="md:col-span-5 space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Category Name</Label>
                      <Input
                        value={rt.name}
                        onChange={(e) => updateRoomType(rt.id, 'name', e.target.value)}
                        placeholder="e.g. Deluxe Room"
                        className="bg-white border-slate-200 text-slate-900 rounded-xl h-11 text-sm font-semibold focus-visible:ring-primary/20"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Capacity (Guests)</Label>
                      <Input
                        type="number"
                        min="1"
                        value={rt.capacity}
                        onChange={(e) => updateRoomType(rt.id, 'capacity', Number(e.target.value))}
                        className="bg-white border-slate-200 text-slate-900 rounded-xl h-11 text-sm font-semibold focus-visible:ring-primary/20"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <Label className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Base Rate / Night (₹)</Label>
                      <Input
                        type="number"
                        min="0"
                        value={rt.defaultPrice}
                        onChange={(e) => updateRoomType(rt.id, 'defaultPrice', Number(e.target.value))}
                        className="bg-white border-slate-200 text-slate-900 rounded-xl h-11 text-sm font-semibold focus-visible:ring-primary/20"
                      />
                    </div>

                    <div className="md:col-span-1 flex justify-end pt-5">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={roomTypes.length <= 1}
                        onClick={() => removeRoomType(rt.id)}
                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </div>
          )}

          {/* STEP 3: PHYSICAL ROOM INVENTORY */}
          {currentStep === 3 && (
            <div>
              <CardHeader className="p-8 pb-4">
                <CardTitle className="text-2xl font-black text-slate-900 flex items-center gap-3">
                  <DoorOpen className="h-6 w-6 text-primary" /> Physical Room Numbers
                </CardTitle>
                <CardDescription className="text-slate-500 font-medium text-sm">
                  Assign physical room numbers for each category. Separate multiple room numbers with commas.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-8 space-y-6">
                {roomTypes.map((rt) => {
                  const parsed = parseRoomNumbers(rt.roomNumbersText);
                  return (
                    <div key={rt.id} className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-xl bg-primary/10 text-primary">
                            <BedDouble className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="text-base font-black text-slate-900">{rt.name}</h4>
                            <p className="text-xs text-slate-500 font-medium">₹{rt.defaultPrice}/night • {rt.capacity} Guests</p>
                          </div>
                        </div>
                        <Badge className="bg-primary/10 text-primary font-bold border-none text-xs">
                          {parsed.length} {parsed.length === 1 ? 'Room' : 'Rooms'}
                        </Badge>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                          Room Numbers (comma-separated)
                        </Label>
                        <Input
                          value={rt.roomNumbersText}
                          onChange={(e) => updateRoomType(rt.id, 'roomNumbersText', e.target.value)}
                          placeholder="e.g. 101, 102, 103, 104"
                          className="bg-white border-slate-200 text-slate-900 rounded-xl h-12 text-sm font-mono focus-visible:ring-primary/20"
                        />
                      </div>

                      {parsed.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {parsed.map((num, i) => (
                            <span
                              key={i}
                              className="px-3 py-1 rounded-lg bg-white text-slate-800 text-xs font-bold font-mono border border-slate-200 shadow-xs"
                            >
                              Room {num}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </div>
          )}

          {/* STEP 4: REVIEW & LAUNCH */}
          {currentStep === 4 && (
            <div>
              <CardHeader className="p-8 pb-4">
                <CardTitle className="text-2xl font-black text-slate-900 flex items-center gap-3">
                  <Sparkles className="h-6 w-6 text-amber-500" /> Review & Launch Property
                </CardTitle>
                <CardDescription className="text-slate-500 font-medium text-sm">
                  Verify your configuration before launching your hotel workspace.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-8 space-y-6">
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex items-center gap-3">
                    <Building2 className="h-5 w-5 text-primary" />
                    <h3 className="text-lg font-black text-slate-900">{propertyData.name}</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-medium text-slate-600">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      <span>{propertyData.address}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-slate-400" />
                      <span>Check-in: {propertyData.checkInTime} | Check-out: {propertyData.checkOutTime}</span>
                    </div>
                    {propertyData.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-slate-400" />
                        <span>{propertyData.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Percent className="h-4 w-4 text-slate-400" />
                      <span>Standard GST / Tax: {propertyData.taxPercentage}%</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
                    <span>Configured Categories ({roomTypes.length})</span>
                    <span>Total Rooms: {getTotalRoomsCount()}</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {roomTypes.map((rt) => {
                      const rooms = parseRoomNumbers(rt.roomNumbersText);
                      return (
                        <div key={rt.id} className="p-5 rounded-2xl bg-white border border-slate-200 space-y-2 shadow-xs">
                          <div className="flex items-center justify-between">
                            <h5 className="text-sm font-black text-slate-900">{rt.name}</h5>
                            <span className="text-xs font-black text-primary">₹{rt.defaultPrice}/night</span>
                          </div>
                          <p className="text-xs text-slate-500">Max {rt.capacity} Guests • {rooms.length} Units</p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {rooms.map((num, i) => (
                              <span key={i} className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-700 border border-slate-200">
                                #{num}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                  Your property and room inventory will be instantly isolated and managed under your secure tenant partition.
                </div>
              </CardContent>
            </div>
          )}

          {/* Footer Actions */}
          <div className="p-6 md:p-8 bg-slate-50/90 border-t border-slate-200 flex items-center justify-between">
            <Button
              variant="ghost"
              disabled={currentStep === 1 || isSubmitting}
              onClick={handlePrev}
              className="rounded-xl font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 gap-2"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>

            {currentStep < 4 ? (
              <Button
                onClick={handleNext}
                className="rounded-xl font-black bg-primary hover:bg-primary/90 text-white px-6 gap-2 shadow-lg shadow-primary/20"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                disabled={isSubmitting}
                onClick={handleLaunch}
                className="rounded-xl font-black bg-emerald-600 hover:bg-emerald-500 text-white px-8 gap-2 shadow-lg shadow-emerald-600/30"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Provisioning Hotel...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Complete Setup & Launch
                  </>
                )}
              </Button>
            )}
          </div>
        </Card>
      </main>

      {/* Footer Branding */}
      <footer className="max-w-4xl mx-auto w-full text-center text-xs font-medium text-slate-400 z-10 py-4">
        TravelsPuri Multi-Tenant Hospitality Platform
      </footer>
    </div>
  );
}
