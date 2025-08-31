import { MessageCircle, Zap, Shield, Clock, Users, Sparkles, type LucideIcon } from "lucide-react";

export interface PlusPointItem {
  icon: LucideIcon;
  title: string;
  content: string;
}

export const plusPointsData: PlusPointItem[] = [
  {
    icon: MessageCircle,
    title: "Intelligent Conversations",
    content: "Chat naturally with your PDFs using advanced AI that understands context and provides meaningful answers to complex questions.",
  },
  {
    icon: Zap,
    title: "Lightning Fast Processing",
    content: "Get instant responses and process documents in seconds. Our optimized AI ensures you never wait for answers.",
  },
  {
    icon: Shield,
    title: "Secure & Private",
    content: "Your documents are encrypted and processed securely. We prioritize your privacy and never store sensitive information.",
  },
  {
    icon: Clock,
    title: "24/7 Available",
    content: "Access your PDF tools and AI chat anytime, anywhere. Our platform is always ready when you need it most.",
  },
  {
    icon: Users,
    title: "Team Collaboration",
    content: "Share insights and collaborate with your team. Perfect for businesses, students, and research groups.",
  },
  {
    icon: Sparkles,
    title: "Constantly Improving",
    content: "Regular updates and new features powered by the latest AI advances. Your PDF experience keeps getting better.",
  },
];
