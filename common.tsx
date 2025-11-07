
import React from 'react';
import { View } from '../types'; // Adjust import based on your types location

// --- Helper Components ---

export const NavItem: React.FC<{ icon: React.ReactNode; label: string; isActive: boolean; onClick: () => void }> = ({ icon, label, isActive, onClick }) => (
    <button
        onClick={onClick}
        className={`flex items-center w-full px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-150 relative ${
            isActive
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-gray-600 dark:text-gray-300 hover:bg-slate-200 dark:hover:bg-slate-700'
        }`}
    >
        {isActive && <span className="absolute left-0 top-0 bottom-0 w-1 bg-blue-400 rounded-r-full"></span>}
        {icon}
        <span className="ml-4 font-semibold">{label}</span>
    </button>
);

export const Spinner: React.FC<{className?: string}> = ({className = ''}) => (
    <div className={`flex justify-center items-center ${className}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
    </div>
);

// New: StatCard component for displaying key statistics
export const StatCard: React.FC<{ title: string; value: string | number; icon: React.ReactNode }> = ({ title, value, icon }) => (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg flex items-center space-x-4">
        <div className="flex-shrink-0">
            {icon}
        </div>
        <div>
            <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">{title}</p>
            <p className="text-3xl font-bold text-slate-800 dark:text-white">{value}</p>
        </div>
    </div>
);
