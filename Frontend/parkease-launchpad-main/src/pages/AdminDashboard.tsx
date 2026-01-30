import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminAPI, slotAPI, bookingsAPI } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Link, useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import AdminAnalytics from "@/components/AdminAnalytics";

type BookingInfo = {
  bookingId: string;
  userName: string;
  userEmail: string;
  vehicleNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string;
  status: string;
};

type Slot = { 
  _id: string; 
  slotNumber: string; 
  status: string; 
  description?: string;
  currentlyBooked?: boolean;
  currentBooking?: BookingInfo | null;
};

type Booking = {
  id: string;
  slot: {
    _id: string;
    slotNumber: string;
    status: string;
  } | null;
  user: {
    id: string;
    name: string;
    email: string;
  } | null;
  vehicleNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string;
  status: string;
  totalAmount: number;
};

const LOCATIONS = [
  { id: "mbd", name: "MBD Mall", prefix: "A" },
  { id: "city-center", name: "City Center", prefix: "B" },
  { id: "railway", name: "Railway Station", prefix: "C" },
];

const AdminDashboard = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"slots" | "bookings" | "analytics">("analytics");
  const [form, setForm] = useState({ locationId: LOCATIONS[0].id, number: "", status: "available", description: "" });
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [newStatus, setNewStatus] = useState("");

  useEffect(() => {
    // Use role from localStorage (stored during login)
    const userRole = localStorage.getItem("userRole");
    if (!userRole || userRole.toUpperCase() !== "ADMIN") {
      toast({ title: "Access denied", description: "Admin only. Please log in as admin." });
      navigate("/login", { replace: true });
      return;
    }
    refreshData();
    // Auto-refresh every 30 seconds
    const interval = setInterval(refreshData, 30000);
    return () => clearInterval(interval);
  }, []);

  const refreshData = async () => {
    await Promise.all([refreshSlots(), refreshBookings()]);
  };

  const refreshSlots = async () => {
    setLoading(true);
    try {
      const data = await slotAPI.getAll();
      setSlots(data?.slots ?? []);
    } catch (err: any) {
      toast({ title: "Failed to load slots", description: err.message });
    } finally {
      setLoading(false);
    }
  };

  const refreshBookings = async () => {
    try {
      const data = await adminAPI.getAllBookings();
      console.log("Bookings fetched:", data);
      setBookings(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error("Failed to load bookings", err);
      toast({ title: "Failed to load bookings", description: err.message });
    }
  };

  const setField = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const onAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.number) {
      toast({ title: "Missing number", description: "Enter a slot number." });
      return;
    }
    const loc = LOCATIONS.find((l) => l.id === form.locationId)!;
    const slotNumber = `${loc.prefix}${form.number}`.toUpperCase();
    try {
      await adminAPI.addSlot({
        slotNumber,
        available: form.status === "available",
      });
      toast({ title: "Slot added", description: `${slotNumber} created successfully.` });
      setForm((f) => ({ ...f, number: "", description: "" }));
      refreshSlots();
    } catch (err: any) {
      toast({ title: "Add failed", description: err.message || "Could not add slot." });
    }
  };

  // Calculate statistics
  const slotStats = {
    total: slots.length,
    available: slots.filter(s => s.status === "available" && !s.currentlyBooked).length,
    occupied: slots.filter(s => s.status === "occupied" || s.currentlyBooked).length,
    reserved: slots.filter(s => s.status === "reserved").length,
  };

  const bookingStats = {
    total: bookings.length,
    active: bookings.filter(b => ["CONFIRMED", "ACTIVE", "PENDING"].includes(b.status)).length,
    completed: bookings.filter(b => b.status === "COMPLETED").length,
    cancelled: bookings.filter(b => b.status === "CANCELLED").length,
  };

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  const handleSlotClick = (slot: Slot) => {
    setSelectedSlot(slot);
    setNewStatus(slot.currentlyBooked ? "RESERVED" : slot.status.toUpperCase());
    setShowStatusDialog(true);
  };

  const handleUpdateSlotStatus = async () => {
    if (!selectedSlot) return;
    
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"}/admin/slots/${selectedSlot._id}/status`, {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast({ title: "Status updated", description: data.message || "Slot status updated successfully." });
        setShowStatusDialog(false);
        refreshSlots();
      } else {
        toast({ title: "Update failed", description: data.error || "Could not update slot status." });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to update status." });
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"}/admin/slots/bookings/${bookingId}/cancel`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json",
        },
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast({ title: "Booking cancelled", description: data.message || "Booking cancelled successfully." });
        setShowStatusDialog(false);
        refreshData();
      } else {
        toast({ title: "Cancel failed", description: data.error || "Could not cancel booking." });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to cancel booking." });
    }
  };

  const handleSyncStatuses = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"}/admin/slots/sync-status`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`,
          "Content-Type": "application/json",
        },
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast({ title: "Sync complete", description: "Slot statuses synchronized with bookings." });
        refreshData();
      } else {
        toast({ title: "Sync failed", description: data.error || "Could not sync statuses." });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to sync statuses." });
    }
  };

  const handleDeleteSlot = async () => {
    if (!selectedSlot) return;
    const confirmDelete = window.confirm(`Delete slot ${selectedSlot.slotNumber}? This cannot be undone.`);
    if (!confirmDelete) return;
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"}/admin/slots/${selectedSlot._id}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("token")}`,
        },
      });
      const maybeJson = await response.text();
      let data: any = {};
      try { data = JSON.parse(maybeJson); } catch {}
      if (response.ok) {
        toast({ title: "Slot deleted", description: data?.message || `Slot ${selectedSlot.slotNumber} removed.` });
        setShowStatusDialog(false);
        refreshSlots();
      } else {
        toast({ title: "Delete failed", description: data?.error || "Could not delete slot." });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to delete slot." });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background/80 backdrop-blur">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
          <div className="flex gap-3">
            <Button asChild variant="outline"><Link to="/dashboard">User Dashboard</Link></Button>
            <Button asChild variant="accent"><Link to="/">Home</Link></Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8 space-y-8">
        {/* Statistics Overview */}
        <section className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardContent className="pt-6">
              <h2 className="text-xl font-semibold mb-4">Slot Statistics</h2>
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center p-3 bg-muted rounded-lg">
                  <div className="text-2xl font-bold">{slotStats.total}</div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
                <div className="text-center p-3 bg-green-100 dark:bg-green-900 rounded-lg">
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">{slotStats.available}</div>
                  <div className="text-xs text-muted-foreground">Available</div>
                </div>
                <div className="text-center p-3 bg-red-100 dark:bg-red-900 rounded-lg">
                  <div className="text-2xl font-bold text-red-600 dark:text-red-400">{slotStats.occupied}</div>
                  <div className="text-xs text-muted-foreground">Occupied</div>
                </div>
                <div className="text-center p-3 bg-yellow-100 dark:bg-yellow-900 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{slotStats.reserved}</div>
                  <div className="text-xs text-muted-foreground">Reserved</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <h2 className="text-xl font-semibold mb-4">Booking Statistics</h2>
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center p-3 bg-muted rounded-lg">
                  <div className="text-2xl font-bold">{bookingStats.total}</div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
                <div className="text-center p-3 bg-blue-100 dark:bg-blue-900 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{bookingStats.active}</div>
                  <div className="text-xs text-muted-foreground">Active</div>
                </div>
                <div className="text-center p-3 bg-green-100 dark:bg-green-900 rounded-lg">
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">{bookingStats.completed}</div>
                  <div className="text-xs text-muted-foreground">Completed</div>
                </div>
                <div className="text-center p-3 bg-gray-100 dark:bg-gray-800 rounded-lg">
                  <div className="text-2xl font-bold text-gray-600 dark:text-gray-400">{bookingStats.cancelled}</div>
                  <div className="text-xs text-muted-foreground">Cancelled</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Tab Navigation */}
        <div className="flex gap-2 border-b border-border pb-2">
          <Button 
            variant={activeTab === "analytics" ? "accent" : "ghost"} 
            onClick={() => setActiveTab("analytics")}
          >
            📊 Analytics
          </Button>
          <Button 
            variant={activeTab === "slots" ? "accent" : "ghost"} 
            onClick={() => setActiveTab("slots")}
          >
            🅿️ Manage Slots
          </Button>
          <Button 
            variant={activeTab === "bookings" ? "accent" : "ghost"} 
            onClick={() => setActiveTab("bookings")}
          >
            📋 All Bookings
          </Button>
        </div>

        {activeTab === "analytics" && (
          <AdminAnalytics bookings={bookings} />
        )}

        {activeTab === "slots" && (
          <section className="grid md:grid-cols-2 gap-8">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <h2 className="text-xl font-semibold">Add Parking Slot</h2>
                <form onSubmit={onAddSlot} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Location</Label>
                    <Select value={form.locationId} onValueChange={(v) => setField("locationId", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a location" />
                      </SelectTrigger>
                      <SelectContent>
                        {LOCATIONS.map((l) => (
                          <SelectItem key={l.id} value={l.id}>{l.name} ({l.prefix}*)</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">Slots are grouped by prefix (A/B/C) on user dashboard.</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="number">Slot Number</Label>
                    <Input id="number" placeholder="e.g. 12" value={form.number} onChange={(e) => setField("number", e.target.value)} />
                    <p className="text-xs text-muted-foreground">Final slot ID becomes e.g. A12 for MBD Mall.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Select value={form.status} onValueChange={(v) => setField("status", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="available">Available</SelectItem>
                        <SelectItem value="occupied">Occupied</SelectItem>
                        <SelectItem value="reserved">Reserved</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="desc">Description (optional)</Label>
                    <Input id="desc" value={form.description} onChange={(e) => setField("description", e.target.value)} />
                  </div>
                  <Button type="submit" variant="accent">Add Slot</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold">Current Slot Status</h2>
                  <div className="flex gap-2">
                    <Button onClick={handleSyncStatuses} variant="outline" size="sm">Sync All</Button>
                    <Button onClick={refreshSlots} disabled={loading}>{loading ? "Refreshing..." : "Refresh"}</Button>
                  </div>
                </div>
                {slots.length === 0 ? (
                  <p className="text-muted-foreground">No slots yet. Add some on the left.</p>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-96 overflow-y-auto">
                    {slots.map((s) => {
                      const isMaintenance = s.status?.toLowerCase() === "maintenance";
                      const isBooked = s.currentlyBooked || s.status === "occupied" || s.status === "reserved";
                      const bgColor = isMaintenance
                        ? "bg-yellow-100 dark:bg-yellow-900 border-yellow-300"
                        : isBooked
                          ? "bg-red-100 dark:bg-red-900 border-red-300"
                          : "bg-green-100 dark:bg-green-900 border-green-300";
                      return (
                        <div 
                          key={s._id} 
                          className={`border rounded-md p-3 text-sm ${bgColor} cursor-pointer hover:opacity-80 transition-opacity`}
                          onClick={() => handleSlotClick(s)}
                        >
                          <div className="font-semibold">{s.slotNumber}</div>
                          <div className={`text-xs ${isMaintenance ? "text-yellow-700 dark:text-yellow-400" : isBooked ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                            {isMaintenance ? "🟡 Maintenance" : isBooked ? "🔴 Booked" : "🟢 Available"}
                          </div>
                          {s.currentBooking && (
                            <div className="text-xs mt-1 space-y-0.5">
                              <div className="font-medium">{s.currentBooking.userName}</div>
                              <div>{s.currentBooking.vehicleNumber}</div>
                              <div className="text-muted-foreground">
                                Until: {formatDateTime(s.currentBooking.endTime)}
                              </div>
                            </div>
                          )}
                          {s.description ? <div className="text-xs mt-1 text-muted-foreground">{s.description}</div> : null}
                        </div>
                      );
                    })}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">🟢 Available • 🔴 Booked/Occupied • 🟡 Maintenance • Click a slot to manage</p>
              </CardContent>
            </Card>
          </section>
        )}

        {activeTab === "bookings" && (
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">All Bookings</h2>
                <Button onClick={refreshBookings} disabled={loading}>{loading ? "Refreshing..." : "Refresh"}</Button>
              </div>
              {bookings.length === 0 ? (
                <p className="text-muted-foreground">No bookings found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-2">Slot</th>
                        <th className="text-left p-2">User</th>
                        <th className="text-left p-2">Vehicle</th>
                        <th className="text-left p-2">Start Time</th>
                        <th className="text-left p-2">End Time</th>
                        <th className="text-left p-2">Status</th>
                        <th className="text-left p-2">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((b) => {
                        const statusColor = 
                          ["CONFIRMED", "ACTIVE"].includes(b.status) ? "text-green-600 dark:text-green-400" :
                          b.status === "PENDING" ? "text-yellow-600 dark:text-yellow-400" :
                          b.status === "CANCELLED" ? "text-red-600 dark:text-red-400" :
                          "text-gray-600 dark:text-gray-400";
                        return (
                          <tr key={b.id} className="border-b hover:bg-muted/50">
                            <td className="p-2 font-medium">{b.slot?.slotNumber || "N/A"}</td>
                            <td className="p-2">
                              <div>{b.user?.name || "N/A"}</div>
                              <div className="text-xs text-muted-foreground">{b.user?.email}</div>
                            </td>
                            <td className="p-2">
                              <div>{b.vehicleNumber}</div>
                              <div className="text-xs text-muted-foreground">{b.vehicleType}</div>
                            </td>
                            <td className="p-2">{formatDateTime(b.startTime)}</td>
                            <td className="p-2">{formatDateTime(b.endTime)}</td>
                            <td className={`p-2 font-medium ${statusColor}`}>{b.status}</td>
                            <td className="p-2">₹{b.totalAmount?.toFixed(2) || "0.00"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Slot Status Management Dialog */}
        <Dialog open={showStatusDialog} onOpenChange={setShowStatusDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Manage Slot: {selectedSlot?.slotNumber}</DialogTitle>
              <DialogDescription>
                {selectedSlot?.currentlyBooked 
                  ? "This slot has an active booking. You can cancel the booking or update the status."
                  : "Update the status of this parking slot."}
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              {/* Current Booking Info */}
              {selectedSlot?.currentBooking && (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                  <h4 className="font-medium text-red-700 dark:text-red-400 mb-2">Active Booking</h4>
                  <div className="text-sm space-y-1">
                    <div><strong>User:</strong> {selectedSlot.currentBooking.userName}</div>
                    <div><strong>Email:</strong> {selectedSlot.currentBooking.userEmail}</div>
                    <div><strong>Vehicle:</strong> {selectedSlot.currentBooking.vehicleNumber}</div>
                    <div><strong>Start:</strong> {formatDateTime(selectedSlot.currentBooking.startTime)}</div>
                    <div><strong>End:</strong> {formatDateTime(selectedSlot.currentBooking.endTime)}</div>
                    <div><strong>Status:</strong> {selectedSlot.currentBooking.status}</div>
                  </div>
                  <Button 
                    variant="destructive" 
                    size="sm" 
                    className="mt-3"
                    onClick={() => handleCancelBooking(selectedSlot.currentBooking!.bookingId)}
                  >
                    Cancel This Booking
                  </Button>
                </div>
              )}
              
              {/* Status Selector */}
              <div className="space-y-2">
                <Label>Change Status</Label>
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AVAILABLE">Available</SelectItem>
                    <SelectItem value="OCCUPIED">Occupied</SelectItem>
                    <SelectItem value="RESERVED">Reserved</SelectItem>
                    <SelectItem value="MAINTENANCE">Maintenance</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Note: Cannot set to AVAILABLE if there are active bookings.
                </p>
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowStatusDialog(false)}>Cancel</Button>
              <Button variant="destructive" onClick={handleDeleteSlot}>Delete Slot</Button>
              <Button onClick={handleUpdateSlotStatus}>Update Status</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
};

export default AdminDashboard;
