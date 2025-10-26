import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { StakingSection } from "@/components/sections/StakingSection";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react"; // Icon for the collapse button

// --- CSS for the Breathing Animation ---
// In a real project, you'd put this in your global CSS file (e.g., globals.css)
// For demonstration, it's here.
const breathingAnimationCss = `
  @keyframes breathe {
    0%, 100% {
      transform: scale(1);
      opacity: 0.9;
    }
    50% {
      transform: scale(1.03);
      opacity: 1;
    }
  }
`;

// --- Onboarding Data (unchanged) ---
const onboardingData = [
  {
    title: "How to Mint",
    description: "Our step-by-step guide to minting your first NFT securely and cheaply.",
    circularImgUrl: "https://i.imgur.com/gYfQG3A.jpeg",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Deploy a Collection",
    description: "For creators: Launch your own ERC-721 or ERC-1155 smart contract in minutes.",
    circularImgUrl: "https://i.imgur.com/3Z6lC8g.jpeg",
    listItems: [
      "Connect your wallet.",
      "Go to your Profile from the Circular Avatar.",
      "Complete the Galxe Passport Verification.",
      "This grants you access to Deploy a collection.",
      "Deploying a collection costs 1500 G token.",
      "1000G Deployment fee, 500 Mint Fee (admin mints freely after).",
      "This is paid once by Deployer.",
    ],
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-2",
  },
  {
    title: "Mint an NFT",
    description: "Turn your digital art into a unique, verifiable asset on the blockchain.",
    circularImgUrl: "https://i.imgur.com/eYh0sBw.jpeg",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Buy Your First NFT",
    description: "Explore the marketplace and discover trending collections to buy.",
    circularImgUrl: "https://i.imgur.com/7XqYtFm.jpeg",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Sell & Trade",
    description: "Learn how to list your NFTs, accept offers, and manage your portfolio.",
    circularImgUrl: "https://i.imgur.com/9bNqJjA.jpeg",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
];

// --- New: Data for the small NFT Carousel ---
const trendingNfts = [
    { id: 1, title: "CryptoPunk #7804", imageUrl: "https://i.imgur.com/1N5W97D.jpeg", floorPrice: "10 ETH" },
    { id: 2, title: "BAYC #3749", imageUrl: "https://i.imgur.com/d9j5gVz.jpeg", floorPrice: "8 ETH" },
    { id: 3, title: "Azuki #8928", imageUrl: "https://i.imgur.com/o1L9YvV.jpeg", floorPrice: "5 ETH" },
    { id: 4, title: "Doodles #6914", imageUrl: "https://i.imgur.com/nJg3FjH.jpeg", floorPrice: "3 ETH" },
    { id: 5, title: "CloneX #4594", imageUrl: "https://i.imgur.com/w2Y0N8a.jpeg", floorPrice: "4 ETH" },
    { id: 6, title: "Moonbirds #5668", imageUrl: "https://i.imgur.com/P4qZg1s.jpeg", floorPrice: "6 ETH" },
    { id: 7, title: "Meebit #1234", imageUrl: "https://i.imgur.com/v8tT9Xn.jpeg", floorPrice: "2.5 ETH" },
    { id: 8, title: "Pudgy Penguin #7890", imageUrl: "https://i.imgur.com/x4o7D6A.jpeg", floorPrice: "1.8 ETH" },
];


const Index = () => {
  const location = useLocation();
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(true);

  useEffect(() => {
    // Add the breathing animation styles dynamically
    const styleTag = document.createElement("style");
    styleTag.innerHTML = breathingAnimationCss;
    document.head.appendChild(styleTag);

    return () => {
      // Clean up the style tag when component unmounts
      document.head.removeChild(styleTag);
    };
  }, []); // Run only once on mount

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.substring(1);
      const element = document.getElementById(id);

      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
        });
      }
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return (
    <div
      className="min-h-screen flex flex-col
                 bg-[url('https://i.imgur.com/1eO90Xx.gif')] 
                 bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />
      <div className="flex-1 space-y-16">

        {/* --- New: NFT Carousel Section --- */}
        <div className="container mx-auto px-6 py-4">
          <h3 className="text-xl font-bold mb-4 text-center">Trending NFTs</h3>
          <div className="flex overflow-x-auto gap-4 py-2 scrollbar-hide"> {/* scrollbar-hide hides default scrollbar */}
            {trendingNfts.map((nft) => (
              <div 
                key={nft.id} 
                className="flex-shrink-0 w-36 bg-blue-500/10 dark:bg-blue-900/20 
                           rounded-lg shadow-md overflow-hidden text-center p-2
                           transform hover:scale-105 transition-transform duration-300"
              >
                <img 
                  src={nft.imageUrl} 
                  alt={nft.title} 
                  className="w-full h-28 object-cover rounded-md mb-2"
                />
                <p className="text-sm font-semibold truncate">{nft.title}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Floor: {nft.floor