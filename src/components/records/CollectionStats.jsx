import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Card, CardContent } from "@/components/ui/card";
import { Disc3, Music, Heart, Calendar } from "lucide-react";
import { motion } from "framer-motion";

export default function CollectionStats({ records }) {
  const totalRecords = records.filter(r => r.in_collection).length;
  const wishlistCount = records.filter(r => !r.in_collection).length;
  const uniqueArtists = new Set(records.filter(r => r.in_collection).map(r => r.artist)).size;
  
  const decades = records
    .filter(r => r.in_collection && r.year)
    .reduce((acc, r) => {
      const decade = Math.floor(r.year / 10) * 10;
      acc[decade] = (acc[decade] || 0) + 1;
      return acc;
    }, {});
  
  const topDecade = Object.entries(decades).sort((a, b) => b[1] - a[1])[0];

  const stats = [
    {
      label: "באוסף",
      value: totalRecords,
      icon: Disc3,
      color: "from-stone-500 to-stone-700",
      link: "Collection"
    },
    {
      label: "רשימת משאלות",
      value: wishlistCount,
      icon: Heart,
      color: "from-amber-500 to-amber-600",
      link: "Wishlist"
    },
    {
      label: "אמנים",
      value: uniqueArtists,
      icon: Music,
      color: "from-violet-500 to-violet-600",
      link: "Artists"
    },
    {
      label: topDecade ? `שנות ה-${topDecade[0]}` : "עשור מוביל",
      value: topDecade ? topDecade[1] : 0,
      icon: Calendar,
      color: "from-emerald-500 to-emerald-600",
      link: "Collection"
    }
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
        >
          <Link to={createPageUrl(stat.link)}>
            <Card className="border-0 shadow-md overflow-hidden hover:shadow-xl transition-all cursor-pointer dark:bg-stone-900">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className={`p-2 rounded-lg bg-gradient-to-br ${stat.color}`}>
                    <stat.icon className="w-4 h-4 text-white" />
                  </div>
                </div>
                <div className="text-left">
                  <p className="text-3xl font-bold text-stone-900 dark:text-white">{stat.value}</p>
                  <p className="text-sm text-stone-500 dark:text-stone-400">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}