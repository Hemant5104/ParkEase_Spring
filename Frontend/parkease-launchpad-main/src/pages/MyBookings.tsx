import { useEffect, useMemo, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { bookingsAPI } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";

type SlotInfo = { 
  _id: string; 
  slotNumber: string; 
  status: string; 
  updatedAt?: string;
};

type BookingItem = { 
  id: string;
  slot: SlotInfo | null;
  vehicleNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string;
  status: string;
  totalAmount: number;
  createdAt: string;
};

// Timer component to show elapsed time
const ElapsedTimer = ({ startTime, endTime }: { startTime: string; endTime: string }) => {
  const [elapsed, setElapsed] = useState("");
  const [remaining, setRemaining] = useState("");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"not-started" | "active" | "expired">("active");

  useEffect(() => {
    const updateTimer = () => {
      const now = Date.now();
      const start = new Date(startTime).getTime();
      const end = new Date(endTime).getTime();
      
      const totalDuration = end - start;
      
      // Determine status
      if (now < start) {
        // Booking hasn't started yet
        setStatus("not-started");
        const timeUntilStart = start - now;
        const hours = Math.floor(timeUntilStart / (1000 * 60 * 60));
        const minutes = Math.floor((timeUntilStart % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((timeUntilStart % (1000 * 60)) / 1000);
        setElapsed("Not started");
        setRemaining(
          hours > 0 
            ? `Starts in ${hours}h ${minutes}m ${seconds}s` 
            : `Starts in ${minutes}m ${seconds}s`
        );
        setProgress(0);
      } else if (now > end) {
        // Booking has expired
        setStatus("expired");
        const overTime = now - end;
        const hours = Math.floor(overTime / (1000 * 60 * 60));
        const minutes = Math.floor((overTime % (1000 * 60 * 60)) / (1000 * 60));
        setElapsed(
          hours > 0 
            ? `Overtime: ${hours}h ${minutes}m` 
            : `Overtime: ${minutes}m`
        );
        setRemaining("Expired");
        setProgress(100);
      } else {
        // Booking is active
        setStatus("active");
        const elapsedMs = now - start;
        const remainingMs = end - now;
        
        // Calculate progress percentage
        const progressPercent = Math.min(100, Math.max(0, (elapsedMs / totalDuration) * 100));
        setProgress(progressPercent);
        
        // Format elapsed time
        const elapsedHours = Math.floor(elapsedMs / (1000 * 60 * 60));
        const elapsedMinutes = Math.floor((elapsedMs % (1000 * 60 * 60)) / (1000 * 60));
        const elapsedSeconds = Math.floor((elapsedMs % (1000 * 60)) / 1000);
        setElapsed(
          elapsedHours > 0 
            ? `${elapsedHours}h ${elapsedMinutes}m ${elapsedSeconds}s` 
            : `${elapsedMinutes}m ${elapsedSeconds}s`
        );
        
        // Format remaining time
        const remainingHours = Math.floor(remainingMs / (1000 * 60 * 60));
        const remainingMinutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
        const remainingSeconds = Math.floor((remainingMs % (1000 * 60)) / 1000);
        setRemaining(
          remainingHours > 0 
            ? `${remainingHours}h ${remainingMinutes}m ${remainingSeconds}s` 
            : `${remainingMinutes}m ${remainingSeconds}s`
        );
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [startTime, endTime]);

  const getProgressColor = () => {
    if (status === "expired") return "bg-red-500";
    if (status === "not-started") return "bg-blue-500";
    return "bg-green-500";
  };

  const getElapsedColor = () => {
    if (status === "expired") return "text-red-600";
    if (status === "not-started") return "text-blue-600";
    return "text-green-600";
  };

  return (
    <div className="space-y-2">
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div 
          className={`h-2 rounded-full transition-all ${getProgressColor()}`}
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="flex justify-between text-xs">
        <span className={`font-medium ${getElapsedColor()}`}>⏱️ {elapsed}</span>
        <span className={`font-medium ${status === "expired" ? "text-red-600" : status === "not-started" ? "text-blue-600" : "text-orange-600"}`}>
          ⏳ {remaining}
        </span>
      </div>
    </div>
  );
};

const MyBookings = () => {
  const { toast } = useToast();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const data = await bookingsAPI.myList();
      setBookings(data?.bookings ?? []);
    } catch (err: any) {
      toast({ title: "Failed to load bookings", description: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    try {
      await bookingsAPI.cancel(bookingId);
      toast({ title: "Booking cancelled", description: "Your booking has been cancelled successfully." });
      fetchBookings(); // Refresh bookings
    } catch (err: any) {
      toast({ title: "Cancel failed", description: err.message || "Could not cancel booking." });
    } finally {
      setCancellingId(null);
    }
  };

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  const activeBookings = useMemo(() => 
    bookings.filter(b => ["PENDING", "CONFIRMED", "ACTIVE"].includes(b.status)), 
    [bookings]
  );

  const pastBookings = useMemo(() => 
    bookings.filter(b => ["COMPLETED", "CANCELLED"].includes(b.status)), 
    [bookings]
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "CONFIRMED":
      case "ACTIVE":
        return "bg-green-500";
      case "PENDING":
        return "bg-yellow-500";
      case "CANCELLED":
        return "bg-red-500";
      case "COMPLETED":
        return "bg-gray-500";
      default:
        return "bg-blue-500";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background/80 backdrop-blur">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground">My Bookings</h1>
          <div className="flex gap-3">
            <Button onClick={fetchBookings} variant="outline" disabled={loading}>
              {loading ? "Refreshing..." : "Refresh"}
            </Button>
            <Button asChild variant="outline"><Link to="/dashboard">Dashboard</Link></Button>
            <Button asChild variant="accent"><Link to="/">Home</Link></Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8 space-y-8">
        {/* Active Bookings */}
        <section>
          <h2 className="text-xl font-semibold mb-4">Active Bookings ({activeBookings.length})</h2>
          {activeBookings.length === 0 ? (
            <p className="text-muted-foreground">You have no active bookings.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeBookings.map((booking) => (
                <Card key={booking.id} className="overflow-hidden">
                  <CardContent className="p-0">
                    <div className={`h-20 ${getStatusColor(booking.status)} text-white flex flex-col items-center justify-center`}>
                      <div className="text-lg font-bold">{booking.slot?.slotNumber || "N/A"}</div>
                      <div className="text-xs opacity-90">{booking.status}</div>
                    </div>
                    <div className="p-4 space-y-2">
                      {/* Timer */}
                      <ElapsedTimer startTime={booking.startTime} endTime={booking.endTime} />
                      
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Vehicle:</span>
                        <span className="font-medium">{booking.vehicleNumber}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Type:</span>
                        <span>{booking.vehicleType}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Start:</span>
                        <span>{formatDateTime(booking.startTime)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">End:</span>
                        <span>{formatDateTime(booking.endTime)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Amount:</span>
                        <span className="font-medium">₹{booking.totalAmount?.toFixed(2) || "0.00"}</span>
                      </div>
                      <Button 
                        onClick={() => handleCancel(booking.id)}
                        disabled={cancellingId === booking.id}
                        variant="destructive" 
                        className="w-full mt-2"
                      >
                        {cancellingId === booking.id ? "Cancelling..." : "Cancel Booking"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Past Bookings */}
        <section>
          <h2 className="text-xl font-semibold mb-4">Past Bookings ({pastBookings.length})</h2>
          {pastBookings.length === 0 ? (
            <p className="text-muted-foreground">No past bookings.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pastBookings.map((booking) => (
                <Card key={booking.id} className="overflow-hidden opacity-75">
                  <CardContent className="p-0">
                    <div className={`h-16 ${getStatusColor(booking.status)} text-white flex flex-col items-center justify-center`}>
                      <div className="text-lg font-bold">{booking.slot?.slotNumber || "N/A"}</div>
                      <div className="text-xs opacity-90">{booking.status}</div>
                    </div>
                    <div className="p-3 space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Vehicle:</span>
                        <span>{booking.vehicleNumber}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Period:</span>
                        <span>{formatDateTime(booking.startTime).split(',')[0]}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Amount:</span>
                        <span>₹{booking.totalAmount?.toFixed(2) || "0.00"}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        <p className="text-xs text-muted-foreground">
          🟢 Confirmed/Active • 🟡 Pending • 🔴 Cancelled • ⚫ Completed
        </p>
      </main>
    </div>
  );
};

export default MyBookings;
