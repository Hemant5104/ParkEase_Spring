import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, Smartphone, Banknote, CheckCircle2, Loader2 } from "lucide-react";

type PaymentMethod = "upi" | "card" | "cash";

const Payment = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  
  const bookingId = searchParams.get("bookingId");
  const amount = searchParams.get("amount") || "0";
  const slotNumber = searchParams.get("slot") || "N/A";
  const startTime = searchParams.get("start") || "";
  const endTime = searchParams.get("end") || "";
  
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  
  // UPI form state
  const [upiId, setUpiId] = useState("");
  
  // Card form state
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardName, setCardName] = useState("");

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || "";
    const parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }
    return parts.length ? parts.join(" ") : value;
  };

  const formatExpiry = (value: string) => {
    const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
    if (v.length >= 2) {
      return v.substring(0, 2) + "/" + v.substring(2, 4);
    }
    return v;
  };

  const validatePayment = () => {
    if (paymentMethod === "upi") {
      if (!upiId || !upiId.includes("@")) {
        toast({ title: "Invalid UPI ID", description: "Please enter a valid UPI ID (e.g., name@upi)" });
        return false;
      }
    } else if (paymentMethod === "card") {
      if (cardNumber.replace(/\s/g, "").length < 16) {
        toast({ title: "Invalid Card Number", description: "Please enter a valid 16-digit card number" });
        return false;
      }
      if (cardExpiry.length < 5) {
        toast({ title: "Invalid Expiry", description: "Please enter a valid expiry date (MM/YY)" });
        return false;
      }
      if (cardCvv.length < 3) {
        toast({ title: "Invalid CVV", description: "Please enter a valid CVV" });
        return false;
      }
      if (!cardName.trim()) {
        toast({ title: "Missing Name", description: "Please enter cardholder name" });
        return false;
      }
    }
    return true;
  };

  const handlePayment = async () => {
    if (!validatePayment()) return;
    
    setProcessing(true);
    
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    setProcessing(false);
    setSuccess(true);
    
    toast({ 
      title: "Payment Successful! ✓", 
      description: `₹${parseFloat(amount).toFixed(2)} paid via ${paymentMethod.toUpperCase()}` 
    });
    
    // Redirect to my bookings after 3 seconds
    setTimeout(() => {
      navigate("/my-bookings", { replace: true });
    }, 3000);
  };

  if (success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-10 pb-10">
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-12 h-12 text-green-600" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-green-600 mb-2">Payment Successful!</h2>
            <p className="text-muted-foreground mb-4">Your booking has been confirmed.</p>
            <div className="bg-muted rounded-lg p-4 space-y-2 text-sm mb-6">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Slot:</span>
                <span className="font-medium">{slotNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount Paid:</span>
                <span className="font-medium text-green-600">₹{parseFloat(amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Method:</span>
                <span className="font-medium">{paymentMethod.toUpperCase()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Transaction ID:</span>
                <span className="font-mono text-xs">{`TXN${Date.now()}`}</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">Redirecting to My Bookings...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-lg mx-auto space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-bold">Complete Payment</h1>
          <p className="text-muted-foreground">Secure payment for your parking slot</p>
        </div>

        {/* Booking Summary */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Booking Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Slot:</span>
              <span className="font-medium">{slotNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Start:</span>
              <span>{formatDateTime(startTime)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">End:</span>
              <span>{formatDateTime(endTime)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold border-t pt-2 mt-2">
              <span>Total Amount:</span>
              <span className="text-green-600">₹{parseFloat(amount).toFixed(2)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Payment Methods */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Select Payment Method</CardTitle>
          </CardHeader>
          <CardContent>
            <RadioGroup value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
              <div className="space-y-3">
                {/* UPI Option */}
                <Label
                  htmlFor="upi"
                  className={`flex items-center space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    paymentMethod === "upi" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                  }`}
                >
                  <RadioGroupItem value="upi" id="upi" />
                  <Smartphone className="w-6 h-6 text-purple-600" />
                  <div className="flex-1">
                    <div className="font-medium">UPI</div>
                    <div className="text-xs text-muted-foreground">Pay using any UPI app</div>
                  </div>
                  <div className="flex gap-1">
                    <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/UPI-Logo-vector.svg/1200px-UPI-Logo-vector.svg.png" alt="UPI" className="h-6" onError={(e) => e.currentTarget.style.display = 'none'} />
                  </div>
                </Label>

                {/* Card Option */}
                <Label
                  htmlFor="card"
                  className={`flex items-center space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    paymentMethod === "card" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                  }`}
                >
                  <RadioGroupItem value="card" id="card" />
                  <CreditCard className="w-6 h-6 text-blue-600" />
                  <div className="flex-1">
                    <div className="font-medium">Credit / Debit Card</div>
                    <div className="text-xs text-muted-foreground">Visa, Mastercard, RuPay</div>
                  </div>
                </Label>

                {/* Cash Option */}
                <Label
                  htmlFor="cash"
                  className={`flex items-center space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    paymentMethod === "cash" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                  }`}
                >
                  <RadioGroupItem value="cash" id="cash" />
                  <Banknote className="w-6 h-6 text-green-600" />
                  <div className="flex-1">
                    <div className="font-medium">Pay at Counter</div>
                    <div className="text-xs text-muted-foreground">Pay cash when you arrive</div>
                  </div>
                </Label>
              </div>
            </RadioGroup>
          </CardContent>
        </Card>

        {/* Payment Details Form */}
        {paymentMethod === "upi" && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Enter UPI Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="upiId">UPI ID</Label>
                <Input
                  id="upiId"
                  placeholder="yourname@upi"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Example: mobilenumber@paytm, name@oksbi, name@ybl
              </p>
            </CardContent>
          </Card>
        )}

        {paymentMethod === "card" && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Enter Card Details</CardTitle>
              <CardDescription>Your card information is secure</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cardNumber">Card Number</Label>
                <Input
                  id="cardNumber"
                  placeholder="1234 5678 9012 3456"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                  maxLength={19}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cardExpiry">Expiry Date</Label>
                  <Input
                    id="cardExpiry"
                    placeholder="MM/YY"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                    maxLength={5}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cardCvv">CVV</Label>
                  <Input
                    id="cardCvv"
                    placeholder="123"
                    type="password"
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    maxLength={4}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cardName">Cardholder Name</Label>
                <Input
                  id="cardName"
                  placeholder="Name on card"
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {paymentMethod === "cash" && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Pay at Counter</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm">
                <p className="text-yellow-800">
                  <strong>Note:</strong> Please pay ₹{parseFloat(amount).toFixed(2)} at the parking counter when you arrive.
                  Show your booking confirmation to the attendant.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Pay Button */}
        <Button 
          onClick={handlePayment} 
          className="w-full h-12 text-lg"
          disabled={processing}
        >
          {processing ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Processing...
            </>
          ) : (
            paymentMethod === "cash" 
              ? "Confirm Booking" 
              : `Pay ₹${parseFloat(amount).toFixed(2)}`
          )}
        </Button>

        {/* Cancel Link */}
        <div className="text-center">
          <Button variant="ghost" asChild>
            <Link to="/dashboard">Cancel and go back</Link>
          </Button>
        </div>

        {/* Security Note */}
        <p className="text-xs text-center text-muted-foreground">
          🔒 Your payment information is encrypted and secure
        </p>
      </div>
    </div>
  );
};

export default Payment;
