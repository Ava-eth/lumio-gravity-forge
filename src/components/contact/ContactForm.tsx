import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageSquare, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { z } from "zod";
const messageSchema = z.object({
  user_name: z.string().trim().min(1, "Name is required").max(100),
  user_email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
  subject: z.string().trim().min(1, "Subject is required").max(200),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(1000),
  category: z.string(),
  priority: z.string()
});
export function ContactForm() {
  const {
    toast
  } = useToast();
  const {
    address
  } = useWallet();
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState({
    user_name: "",
    user_email: "",
    subject: "",
    message: "",
    category: "general",
    priority: "normal"
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const sendMessageMutation = useMutation({
    mutationFn: async (data: any) => {
      // Check if user has any open tickets
      const { data: existingTickets, error: checkError } = await supabase
        .from('support_tickets')
        .select('id, status')
        .eq('user_wallet', address || 'anonymous')
        .in('status', ['open', 'in_progress']);

      if (checkError) throw checkError;

      if (existingTickets && existingTickets.length > 0) {
        throw new Error('You already have an open ticket. Please wait for it to be resolved before creating a new one.');
      }

      // Validate form data
      const validated = messageSchema.parse(data);
      
      // Create support ticket with initial message
      const { data: ticket, error: ticketError } = await supabase
        .from('support_tickets')
        .insert({
          subject: validated.subject,
          category: validated.category,
          priority: validated.priority as any,
          user_wallet: address || 'anonymous',
          status: 'open'
        })
        .select()
        .single();

      if (ticketError) throw ticketError;

      // Add initial message to the ticket
      const { error: messageError } = await supabase
        .from('support_messages')
        .insert({
          ticket_id: ticket.id,
          sender_wallet: address || 'anonymous',
          message: `${validated.message}\n\n---\nName: ${validated.user_name}${validated.user_email ? `\nEmail: ${validated.user_email}` : ''}`,
          is_admin: false
        });

      if (messageError) throw messageError;
    },
    onSuccess: () => {
      toast({
        title: "Message sent!",
        description: "We'll get back to you as soon as possible."
      });
      setIsOpen(false);
      setFormData({
        user_name: "",
        user_email: "",
        subject: "",
        message: "",
        category: "general",
        priority: "normal"
      });
      setErrors({});
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send message",
        description: error.message,
        variant: "destructive"
      });
    }
  });
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    try {
      sendMessageMutation.mutate(formData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.errors.forEach(err => {
          if (err.path[0]) {
            newErrors[err.path[0].toString()] = err.message;
          }
        });
        setErrors(newErrors);
      }
    }
  };
  return <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Send us a message</DialogTitle>
          <DialogDescription>
            We're here to help! Send us a message and we'll get back to you as soon as possible.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="user_name">Your Name *</Label>
              <Input id="user_name" value={formData.user_name} onChange={e => setFormData({
              ...formData,
              user_name: e.target.value
            })} placeholder="John Doe" maxLength={100} />
              {errors.user_name && <p className="text-sm text-destructive">{errors.user_name}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="user_email">Email (optional)</Label>
              <Input id="user_email" type="email" value={formData.user_email} onChange={e => setFormData({
              ...formData,
              user_email: e.target.value
            })} placeholder="john@example.com" maxLength={255} />
              {errors.user_email && <p className="text-sm text-destructive">{errors.user_email}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject">Subject *</Label>
            <Input id="subject" value={formData.subject} onChange={e => setFormData({
            ...formData,
            subject: e.target.value
          })} placeholder="What's your message about?" maxLength={200} />
            {errors.subject && <p className="text-sm text-destructive">{errors.subject}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select value={formData.category} onValueChange={value => setFormData({
              ...formData,
              category: value
            })}>
                <SelectTrigger id="category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General Inquiry</SelectItem>
                  <SelectItem value="support">Technical Support</SelectItem>
                  <SelectItem value="bug">Report a Bug</SelectItem>
                  <SelectItem value="feature">Feature Request</SelectItem>
                  <SelectItem value="partnership">Partnership</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="priority">Priority</Label>
              <Select value={formData.priority} onValueChange={value => setFormData({
              ...formData,
              priority: value
            })}>
                <SelectTrigger id="priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">Message *</Label>
            <Textarea id="message" value={formData.message} onChange={e => setFormData({
            ...formData,
            message: e.target.value
          })} placeholder="Please provide as much detail as possible..." rows={5} maxLength={1000} />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              {errors.message && <p className="text-destructive">{errors.message}</p>}
              <span className="ml-auto">{formData.message.length}/1000</span>
            </div>
          </div>

          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={sendMessageMutation.isPending}>
              <Send className="mr-2 h-4 w-4" />
              {sendMessageMutation.isPending ? "Sending..." : "Send Message"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>;
}