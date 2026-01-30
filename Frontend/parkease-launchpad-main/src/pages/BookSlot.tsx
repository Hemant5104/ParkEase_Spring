import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { slotAPI, userAPI, bookingsAPI } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { addMyBooking, decodeToken, cn } from "@/lib/utils";
import { format } from "date-fns";
import { CalendarIcon, Clock } from "lucide-react";

// Generate time slots in 30-minute intervals
const generateTimeSlots = () => {
  const slots = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const h = hour.toString().padStart(2, "0");
      const m = minute.toString().padStart(2, "0");
      slots.push(`${h}:${m}`);
    }
  }
  return slots;
};

const TIME_SLOTS = generateTimeSlots();

const BookSlot = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [slotNumber, setSlotNumber] = useState("");
  const [form, setForm] = useState({ 
    name: "", 
    vehicleNumber: "", 
    durationMinutes: "60" 
  });
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchSlot = async () => {
      try {
        const data = await slotAPI.getAll();
        const slot = (data?.slots ?? []).find((s: any) => s._id === id);
        if (slot) setSlotNumber(slot.slotNumber);
      } catch {}
    };
    fetchSlot();
    const tokenPayload = decodeToken(localStorage.getItem("token"));
    // Pre-fill from profile if available
    userAPI
      .getProfile()
      .then((res) => {
        const user = res?.user;
        if (user) {
          setForm((f) => ({ ...f, name: user.name ?? f.name, vehicleNumber: user.vehicleNumber ?? f.vehicleNumber }));
        }
      })
      .catch(() => {});
      
    // Set default times based on current time
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const roundedMinute = currentMinute < 30 ? 30 : 0;
    const startHour = currentMinute < 30 ? currentHour : currentHour + 1;
    const startTimeStr = `${startHour.toString().padStart(2, "0")}:${roundedMinute.toString().padStart(2, "0")}`;
    const endHour = startHour + 1;
    const endTimeStr = `${endHour.toString().padStart(2, "0")}:${roundedMinute.toString().padStart(2, "0")}`;
    setStartTime(startTimeStr);
    setEndTime(endTimeStr);
  }, [id]);

  const setField = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  // Calculate duration in minutes between start and end time
  const calculateDuration = () => {
    if (!selectedDate || !startTime || !endTime) return 0;
    const [startH, startM] = startTime.split(":").map(Number);
    const [endH, endM] = endTime.split(":").map(Number);
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;
    return endMinutes > startMinutes ? endMinutes - startMinutes : 0;
  };

  // Calculate cost based on duration
  const calculateCost = () => {
    const durationMinutes = calculateDuration();
    const hours = Math.ceil(durationMinutes / 60);
    return hours * 10; // ₹10 per hour
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (!form.name || !form.vehicleNumber) {
      toast({ title: "Missing fields", description: "Please complete the form." });
      return;
    }
    if (!selectedDate) {
      toast({ title: "Select date", description: "Please select a booking date." });
      return;
    }
    
    const duration = calculateDuration();
    if (duration <= 0) {
      toast({ title: "Invalid time", description: "End time must be after start time." });
      return;
    }
    
    setLoading(true);
    try {
      // Create start and end DateTime
      const [startH, startM] = startTime.split(":").map(Number);
      const [endH, endM] = endTime.split(":").map(Number);
      
      const startDateTime = new Date(selectedDate);
      startDateTime.setHours(startH, startM, 0, 0);
      
      const endDateTime = new Date(selectedDate);
      endDateTime.setHours(endH, endM, 0, 0);
      
      const bookingResult = await bookingsAPI.createWithDateTime(id, startDateTime, endDateTime, form.vehicleNumber, "Car");
      const payload = decodeToken(localStorage.getItem("token"));
      if (payload?.id) addMyBooking(payload.id, id);
      
      // Redirect to payment page with booking details
      const bookingId = bookingResult?.booking?._id || bookingResult?.booking?.id || "";
      const params = new URLSearchParams({
        bookingId,
        amount: cost.toString(),
        slot: slotNumber,
        start: startDateTime.toISOString(),
        end: endDateTime.toISOString()
      });
      navigate(`/payment?${params.toString()}`, { replace: true });
    } catch (err: any) {
      toast({ title: "Booking failed", description: err.message || "Try another slot." });
    } finally {
      setLoading(false);
    }
  };

  const duration = calculateDuration();
  const cost = calculateCost();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md border border-border rounded-xl p-6 md:p-8 shadow-[var(--shadow-smooth)] bg-card">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Book Slot {slotNumber ? `(${slotNumber})` : ""}</h1>
          <p className="text-sm text-muted-foreground">Select date and time for your booking</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={form.name} onChange={(e) => setField("name", e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="vehicleNumber">Vehicle Number</Label>
            <Input id="vehicleNumber" value={form.vehicleNumber} onChange={(e) => setField("vehicleNumber", e.target.value)} required />
          </div>
          
          {/* Date Picker */}
          <div className="space-y-2">
            <Label>Booking Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !selectedDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          
          {/* Time Selection */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Time</Label>
              <Select value={startTime} onValueChange={setStartTime}>
                <SelectTrigger>
                  <Clock className="mr-2 h-4 w-4" />
                  <SelectValue placeholder="Start time" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {TIME_SLOTS.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>End Time</Label>
              <Select value={endTime} onValueChange={setEndTime}>
                <SelectTrigger>
                  <Clock className="mr-2 h-4 w-4" />
                  <SelectValue placeholder="End time" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {TIME_SLOTS.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Booking Summary */}
          {duration > 0 && (
            <div className="bg-muted rounded-lg p-4 space-y-2">
              <h3 className="font-semibold text-sm">Booking Summary</h3>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Date:</span>
                <span>{selectedDate ? format(selectedDate, "PPP") : "-"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Time:</span>
                <span>{startTime} - {endTime}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Duration:</span>
                <span>{Math.floor(duration / 60)}h {duration % 60}m</span>
              </div>
              <div className="flex justify-between text-sm font-semibold border-t pt-2">
                <span>Estimated Cost:</span>
                <span className="text-green-600">₹{cost.toFixed(2)}</span>
              </div>
            </div>
          )}
          
          <Button type="submit" className="w-full" disabled={loading || duration <= 0}>
            {loading ? "Booking..." : "Confirm Booking"}
          </Button>
        </form>
        <div className="mt-4 flex justify-between">
          <Button asChild variant="secondary"><Link to="/dashboard">Back</Link></Button>
          <Button asChild variant="outline"><Link to="/my-bookings">My Bookings</Link></Button>
        </div>
      </div>
    </div>
  );
};

export default BookSlot;
