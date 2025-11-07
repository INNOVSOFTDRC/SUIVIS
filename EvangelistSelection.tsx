import React, { useState, useEffect, useRef } from 'react';
import { Evangelist } from '../types';
import { getAllEvangelists } from '../services/dbService';
import { Spinner } from './common';

interface EvangelistMultiSelectProps {
  selectedEvangelists: string[];
  onChange: (evangelists: string[]) => void;
}

export const EvangelistMultiSelect: React.FC<EvangelistMultiSelectProps> = ({
  selectedEvangelists,
  onChange,
}) => {
  const [registeredEvangelists, setRegisteredEvangelists] = useState<Evangelist[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [newEvangelistInput, setNewEvangelistInput] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchEvangelists = async () => {
      setLoading(true);
      try {
        const data = await getAllEvangelists();
        setRegisteredEvangelists(data);
      } catch (error) {
        console.error("Failed to fetch evangelists for multi-select", error);
      } finally {
        setLoading(false);
      }
    };
    fetchEvangelists();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleRegisteredEvangelistToggle = (name: string) => {
    const newSelection = selectedEvangelists.includes(name)
      ? selectedEvangelists.filter(e => e !== name)
      : [...selectedEvangelists, name];
    onChange(newSelection);
  };

  const handleAddFreeTextEvangelist = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && newEvangelistInput.trim() !== '') {
      e.preventDefault();
      const nameToAdd = newEvangelistInput.trim();
      if (!selectedEvangelists.includes(nameToAdd)) {
        onChange([...selectedEvangelists, nameToAdd]);
      }
      setNewEvangelistInput('');
    }
  };

  const handleRemoveEvangelist = (name: string) => {
    onChange(selectedEvangelists.filter(e => e !== name));
  };

  const registeredEvangelistNames = registeredEvangelists.map(e => e.fullName);
  const freeTextEvangelists = selectedEvangelists.filter(
    name => !registeredEvangelistNames.includes(name)
  );

  return (
    <div className="relative z-20" ref={dropdownRef}>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        Évangéliste(s)
      </label>
      <div
        className="mt-1 p-2 min-h-[40px] bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm cursor-pointer flex flex-wrap items-center gap-2"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        tabIndex={0}
      >
        {selectedEvangelists.length === 0 && (
          <span className="text-gray-500 dark:text-gray-400">Sélectionner ou ajouter...</span>
        )}
        {selectedEvangelists.map(name => (
          <span
            key={name}
            className="flex items-center bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs font-medium px-2.5 py-1 rounded-full"
          >
            {name}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleRemoveEvangelist(name);
              }}
              className="ml-1 -mr-0.5 w-4 h-4 inline-flex items-center justify-center rounded-full bg-transparent hover:bg-blue-200 dark:hover:bg-blue-800 text-blue-600 dark:text-blue-300"
              aria-label={`Supprimer ${name}`}
            >
              &times;
            </button>
          </span>
        ))}
      </div>

      {isOpen && (
        <div className="absolute w-full mt-1 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-md shadow-lg py-1 max-h-60 overflow-y-auto">
          {loading ? (
            <Spinner className="py-4" />
          ) : (
            <>
              <div className="px-3 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-slate-700">
                Évangélistes inscrits
              </div>
              {registeredEvangelists.length === 0 && (
                <p className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">
                  Aucun évangéliste enregistré.
                </p>
              )}
              {registeredEvangelists.map(evangelist => (
                <label
                  key={evangelist.id}
                  className="flex items-center px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedEvangelists.includes(evangelist.fullName)}
                    onChange={() => handleRegisteredEvangelistToggle(evangelist.fullName)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-gray-900 dark:text-gray-100 text-sm">
                    {evangelist.fullName}
                  </span>
                </label>
              ))}

              <div className="px-3 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 border-y border-gray-200 dark:border-slate-700 mt-2">
                Évangélistes non inscrits
              </div>
              <input
                type="text"
                value={newEvangelistInput}
                onChange={(e) => setNewEvangelistInput(e.target.value)}
                onKeyDown={handleAddFreeTextEvangelist}
                placeholder="Ajouter un nom et appuyer sur Entrée..."
                className="block w-full px-3 py-2 bg-slate-100 dark:bg-slate-700 border-b border-gray-300 dark:border-slate-600 focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 dark:text-white text-sm"
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};