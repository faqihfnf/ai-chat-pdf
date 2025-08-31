"use client";
import { motion } from "framer-motion";
import { plusPointsData } from "@/constant/plus-point";

export function PlusPoint() {
  return (
    <section className="w-full py-16 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-bold text-slate-900 mb-4">
            Why Choose <span className="bg-clip-text text-transparent bg-gradient-to-r from-orange-500 to-rose-500">Pidief </span>Platform
          </h2>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">Discover the advantages that make our platform the best choice for all your PDF needs</p>
        </motion.div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plusPointsData.map((item, index) => {
            const Icon = item.icon;

            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="group relative bg-white/30 backdrop-blur-md rounded-2xl p-6 border border-orange-200/50 shadow-lg shadow-rose-200 hover:shadow-rose-300 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 cursor-pointer overflow-hidden hover:bg-gradient-to-tr hover:from-orange-200/50 hover:via-rose-200/50 hover:to-amber-200/50 "
              >
                <div className="relative z-10">
                  <div className="flex items-center gap-4 mb-4">
                    {/* Icon */}
                    <motion.div
                      className="flex items-center justify-center w-16 h-16 bg-gradient-to-br from-orange-100 to-rose-100 rounded-2xl mb-6 group-hover:shadow-lg transition-all duration-300"
                      whileHover={{
                        rotate: 360,
                        scale: 1.1,
                      }}
                      transition={{ duration: 0.6 }}
                    >
                      <Icon className="w-8 h-8 text-orange-600 group-hover:text-rose-600 transition-colors duration-300" />
                    </motion.div>

                    {/* Title */}
                    <h2 className="text-xl font-bold text-slate-900 mb-4 group-hover:text-orange-700 transition-colors duration-300">{item.title}</h2>
                  </div>
                  {/* Content */}
                  <p className="text-slate-600 leading-relaxed group-hover:text-slate-700 transition-colors duration-300 h-28">{item.content}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
