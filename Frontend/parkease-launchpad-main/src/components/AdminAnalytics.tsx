import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, Clock, ParkingCircle, IndianRupee, BarChart3 } from "lucide-react";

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

type Props = {
  bookings: Booking[];
};

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const AdminAnalytics = ({ bookings }: Props) => {
  const [revenuePeriod, setRevenuePeriod] = useState<"day" | "week" | "month" | "year">("month");
  
  // Debug logging
  console.log("AdminAnalytics received bookings:", bookings);
  console.log("Booking statuses:", bookings.map(b => b.status));

  // Valid statuses for analytics (include all non-cancelled)
  const validStatuses = ["CONFIRMED", "ACTIVE", "COMPLETED", "PENDING"];

  // Calculate most used slot
  const slotUsage = useMemo(() => {
    const usage: Record<string, number> = {};
    bookings.forEach((b) => {
      if (b.slot?.slotNumber && validStatuses.includes(b.status)) {
        usage[b.slot.slotNumber] = (usage[b.slot.slotNumber] || 0) + 1;
      }
    });
    
    const sorted = Object.entries(usage).sort((a, b) => b[1] - a[1]);
    return {
      mostUsed: sorted[0] || null,
      top5: sorted.slice(0, 5),
      all: usage
    };
  }, [bookings]);

  // Calculate busiest days
  const dayUsage = useMemo(() => {
    const usage: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    bookings.forEach((b) => {
      if (b.startTime && validStatuses.includes(b.status)) {
        const day = new Date(b.startTime).getDay();
        usage[day] = (usage[day] || 0) + 1;
      }
    });
    
    const maxCount = Math.max(...Object.values(usage), 1);
    return { usage, maxCount };
  }, [bookings]);

  // Calculate peak time slots
  const timeSlotUsage = useMemo(() => {
    const usage: Record<string, number> = {};
    // Initialize time slots
    for (let h = 0; h < 24; h++) {
      const slot = `${h.toString().padStart(2, "0")}:00`;
      usage[slot] = 0;
    }
    
    bookings.forEach((b) => {
      if (b.startTime && validStatuses.includes(b.status)) {
        const hour = new Date(b.startTime).getHours();
        const slot = `${hour.toString().padStart(2, "0")}:00`;
        usage[slot] = (usage[slot] || 0) + 1;
      }
    });
    
    const sorted = Object.entries(usage).sort((a, b) => b[1] - a[1]);
    const maxCount = sorted[0]?.[1] || 1;
    
    return { usage, sorted, maxCount, peakTime: sorted[0] };
  }, [bookings]);

  // Calculate revenue by period
  const revenueData = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);
    
    let dayRevenue = 0;
    let weekRevenue = 0;
    let monthRevenue = 0;
    let yearRevenue = 0;
    let totalRevenue = 0;
    
    // Monthly breakdown for chart
    const monthlyRevenue: Record<number, number> = {};
    for (let i = 0; i < 12; i++) monthlyRevenue[i] = 0;
    
    // Daily breakdown for current month
    const dailyRevenue: Record<number, number> = {};
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= daysInMonth; i++) dailyRevenue[i] = 0;
    
    bookings.forEach((b) => {
      if (validStatuses.includes(b.status) && b.totalAmount) {
        const bookingDate = new Date(b.startTime);
        totalRevenue += b.totalAmount;
        
        // Year check
        if (bookingDate >= yearStart) {
          yearRevenue += b.totalAmount;
          monthlyRevenue[bookingDate.getMonth()] += b.totalAmount;
        }
        
        // Month check
        if (bookingDate >= monthStart) {
          monthRevenue += b.totalAmount;
          dailyRevenue[bookingDate.getDate()] = (dailyRevenue[bookingDate.getDate()] || 0) + b.totalAmount;
        }
        
        // Week check
        if (bookingDate >= weekStart) {
          weekRevenue += b.totalAmount;
        }
        
        // Day check
        if (bookingDate >= todayStart) {
          dayRevenue += b.totalAmount;
        }
      }
    });
    
    return { dayRevenue, weekRevenue, monthRevenue, yearRevenue, totalRevenue, monthlyRevenue, dailyRevenue };
  }, [bookings]);

  const getRevenueByPeriod = () => {
    switch (revenuePeriod) {
      case "day": return revenueData.dayRevenue;
      case "week": return revenueData.weekRevenue;
      case "month": return revenueData.monthRevenue;
      case "year": return revenueData.yearRevenue;
      default: return revenueData.monthRevenue;
    }
  };

  const formatTime12h = (time24: string) => {
    const hour = parseInt(time24.split(":")[0]);
    if (hour === 0) return "12 AM";
    if (hour === 12) return "12 PM";
    return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
  };

  // CSV helpers
  const csvEscape = (val: any) => {
    if (val === null || val === undefined) return "";
    const s = String(val);
    const needsQuotes = /[",\n]/.test(s);
    const escaped = s.replace(/"/g, '""');
    return needsQuotes ? `"${escaped}"` : escaped;
  };

  const downloadCSV = (filename: string, headers: string[], rows: any[][]) => {
    const lines = [headers.join(",")].concat(
      rows.map((r) => r.map(csvEscape).join(","))
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportBookingsCSV = () => {
    const headers = [
      "Booking ID",
      "Slot",
      "User Name",
      "User Email",
      "Vehicle Number",
      "Vehicle Type",
      "Start Time",
      "End Time",
      "Status",
      "Amount",
      "Day",
      "Hour",
    ];
    const rows = (bookings || [])
      .filter((b) => validStatuses.includes(b.status))
      .map((b) => {
        const start = new Date(b.startTime);
        return [
          b.id,
          b.slot?.slotNumber || "",
          b.user?.name || "",
          b.user?.email || "",
          b.vehicleNumber || "",
          b.vehicleType || "",
          b.startTime,
          b.endTime,
          b.status,
          b.totalAmount ?? 0,
          DAYS[start.getDay()],
          start.getHours(),
        ];
      });
    downloadCSV(`bookings_${new Date().toISOString().slice(0,10)}.csv`, headers, rows);
  };

  const exportMonthlyRevenueCSV = () => {
    const headers = ["Month", "Revenue"];
    const rows = MONTHS.map((m, idx) => [m, revenueData.monthlyRevenue[idx] || 0]);
    downloadCSV("revenue_monthly.csv", headers, rows);
  };

  const exportDailyRevenueCSV = () => {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const headers = ["Date", "Revenue"];
    const rows = Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const dateStr = new Date(now.getFullYear(), now.getMonth(), day).toISOString().slice(0, 10);
      return [dateStr, revenueData.dailyRevenue[day] || 0];
    });
    downloadCSV("revenue_daily_current_month.csv", headers, rows);
  };

  const exportSlotUsageCSV = () => {
    const headers = ["Slot", "Bookings"];
    const entries = Object.entries(slotUsage.all || {});
    const rows = entries.map(([slot, count]) => [slot, count]);
    downloadCSV("slot_usage.csv", headers, rows);
  };

  const exportHourlyDistributionCSV = () => {
    const headers = ["Hour", "Bookings"];
    const rows = Array.from({ length: 24 }, (_, h) => {
      const key = `${h.toString().padStart(2, "0")}:00`;
      return [key, timeSlotUsage.usage[key] || 0];
    });
    downloadCSV("hourly_distribution.csv", headers, rows);
  };

  const exportBookingsByDayCSV = () => {
    const headers = ["Day", "Bookings"];
    const rows = DAYS.map((day, idx) => [day, dayUsage.usage[idx] || 0]);
    downloadCSV("bookings_by_day.csv", headers, rows);
  };

  return (
    <div className="space-y-6">
      {/* Top Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Most Used Slot */}
        <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 border-purple-200 dark:border-purple-800">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500 rounded-lg">
                <ParkingCircle className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Most Used Slot</p>
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">
                  {slotUsage.mostUsed ? slotUsage.mostUsed[0] : "N/A"}
                </p>
                {slotUsage.mostUsed && (
                  <p className="text-xs text-muted-foreground">{slotUsage.mostUsed[1]} bookings</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Peak Time */}
        <Card className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900/20 dark:to-orange-800/20 border-orange-200 dark:border-orange-800">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-500 rounded-lg">
                <Clock className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Peak Hour</p>
                <p className="text-2xl font-bold text-orange-700 dark:text-orange-300">
                  {timeSlotUsage.peakTime ? formatTime12h(timeSlotUsage.peakTime[0]) : "N/A"}
                </p>
                {timeSlotUsage.peakTime && (
                  <p className="text-xs text-muted-foreground">{timeSlotUsage.peakTime[1]} bookings</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Busiest Day */}
        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 border-blue-200 dark:border-blue-800">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500 rounded-lg">
                <BarChart3 className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Busiest Day</p>
                {(() => {
                  const maxDay = Object.entries(dayUsage.usage).reduce((a, b) => a[1] > b[1] ? a : b);
                  return (
                    <>
                      <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                        {DAYS[parseInt(maxDay[0])].slice(0, 3)}
                      </p>
                      <p className="text-xs text-muted-foreground">{maxDay[1]} bookings</p>
                    </>
                  );
                })()}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total Revenue */}
        <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 border-green-200 dark:border-green-800">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-500 rounded-lg">
                <IndianRupee className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                  ₹{revenueData.totalRevenue.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">All time</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analytics */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Revenue Card */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-500" />
                Revenue Analytics
              </CardTitle>
              <div className="flex items-center gap-2">
                <Select value={revenuePeriod} onValueChange={(v: any) => setRevenuePeriod(v)}>
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">Today</SelectItem>
                    <SelectItem value="week">This Week</SelectItem>
                    <SelectItem value="month">This Month</SelectItem>
                    <SelectItem value="year">This Year</SelectItem>
                  </SelectContent>
                </Select>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">Download CSV</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={exportBookingsCSV}>Bookings</DropdownMenuItem>
                    <DropdownMenuItem onClick={exportMonthlyRevenueCSV}>Revenue (Monthly)</DropdownMenuItem>
                    <DropdownMenuItem onClick={exportDailyRevenueCSV}>Revenue (Daily, Current Month)</DropdownMenuItem>
                    <DropdownMenuItem onClick={exportSlotUsageCSV}>Slot Usage</DropdownMenuItem>
                    <DropdownMenuItem onClick={exportHourlyDistributionCSV}>Hourly Distribution</DropdownMenuItem>
                    <DropdownMenuItem onClick={exportBookingsByDayCSV}>Bookings by Day</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-center py-4">
              <p className="text-4xl font-bold text-green-600 dark:text-green-400">
                ₹{getRevenueByPeriod().toLocaleString()}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {revenuePeriod === "day" && "Today's Revenue"}
                {revenuePeriod === "week" && "This Week's Revenue"}
                {revenuePeriod === "month" && "This Month's Revenue"}
                {revenuePeriod === "year" && "This Year's Revenue"}
              </p>
            </div>
            
            {/* Monthly Revenue Bar Chart (shown for year view) */}
            {revenuePeriod === "year" && (
              <div className="mt-4">
                <p className="text-xs text-muted-foreground mb-2">Monthly Breakdown</p>
                <div className="flex items-end gap-1 h-24">
                  {MONTHS.map((month, idx) => {
                    const value = revenueData.monthlyRevenue[idx] || 0;
                    const maxVal = Math.max(...Object.values(revenueData.monthlyRevenue), 1);
                    const height = (value / maxVal) * 100;
                    return (
                      <div key={month} className="flex-1 flex flex-col items-center">
                        <div 
                          className="w-full bg-green-500 rounded-t transition-all hover:bg-green-600"
                          style={{ height: `${Math.max(height, 2)}%` }}
                          title={`${month}: ₹${value.toLocaleString()}`}
                        />
                        <span className="text-[10px] text-muted-foreground mt-1">{month.slice(0, 1)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            
            {/* Revenue Summary Grid */}
            <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t">
              <div className="text-center p-2 bg-muted rounded-lg">
                <p className="text-lg font-semibold">₹{revenueData.dayRevenue.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Today</p>
              </div>
              <div className="text-center p-2 bg-muted rounded-lg">
                <p className="text-lg font-semibold">₹{revenueData.weekRevenue.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">This Week</p>
              </div>
              <div className="text-center p-2 bg-muted rounded-lg">
                <p className="text-lg font-semibold">₹{revenueData.monthRevenue.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">This Month</p>
              </div>
              <div className="text-center p-2 bg-muted rounded-lg">
                <p className="text-lg font-semibold">₹{revenueData.yearRevenue.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">This Year</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Busiest Days Bar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-500" />
              Bookings by Day
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {DAYS.map((day, idx) => {
                const count = dayUsage.usage[idx] || 0;
                const percentage = (count / dayUsage.maxCount) * 100;
                const isHighest = count === dayUsage.maxCount && count > 0;
                return (
                  <div key={day} className="flex items-center gap-3">
                    <span className="w-12 text-sm font-medium">{day.slice(0, 3)}</span>
                    <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all ${
                          isHighest ? "bg-blue-600" : "bg-blue-400"
                        }`}
                        style={{ width: `${Math.max(percentage, 0)}%` }}
                      />
                    </div>
                    <span className={`w-8 text-sm text-right ${isHighest ? "font-bold text-blue-600" : ""}`}>
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row - Time Slots and Top Slots */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Hourly Distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-500" />
              Hourly Booking Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: 24 }, (_, h) => {
                const timeKey = `${h.toString().padStart(2, "0")}:00`;
                const count = timeSlotUsage.usage[timeKey] || 0;
                const intensity = count / timeSlotUsage.maxCount;
                const isPeak = count === timeSlotUsage.maxCount && count > 0;
                return (
                  <div 
                    key={h}
                    className={`p-2 rounded-lg text-center transition-all cursor-default ${
                      isPeak 
                        ? "bg-orange-500 text-white ring-2 ring-orange-300" 
                        : intensity > 0.7 
                          ? "bg-orange-400 text-white"
                          : intensity > 0.4
                            ? "bg-orange-300 text-orange-900"
                            : intensity > 0
                              ? "bg-orange-100 dark:bg-orange-900/30"
                              : "bg-muted"
                    }`}
                    title={`${formatTime12h(timeKey)}: ${count} bookings`}
                  >
                    <div className="text-xs font-medium">{h}</div>
                    <div className="text-[10px]">{count > 0 ? count : "-"}</div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-center">
              Hours shown in 24h format • Darker = More bookings
            </p>
          </CardContent>
        </Card>

        {/* Top 5 Most Used Slots */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <ParkingCircle className="w-5 h-5 text-purple-500" />
              Most Popular Slots
            </CardTitle>
          </CardHeader>
          <CardContent>
            {slotUsage.top5.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No booking data available</p>
            ) : (
              <div className="space-y-3">
                {slotUsage.top5.map(([slot, count], idx) => {
                  const percentage = (count / (slotUsage.top5[0]?.[1] || 1)) * 100;
                  return (
                    <div key={slot} className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        idx === 0 ? "bg-yellow-400 text-yellow-900" :
                        idx === 1 ? "bg-gray-300 text-gray-700" :
                        idx === 2 ? "bg-orange-300 text-orange-800" :
                        "bg-muted text-muted-foreground"
                      }`}>
                        {idx + 1}
                      </div>
                      <span className="w-12 font-semibold">{slot}</span>
                      <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-purple-500 rounded-full"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <span className="w-16 text-sm text-right text-muted-foreground">
                        {count} {count === 1 ? "time" : "times"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminAnalytics;
