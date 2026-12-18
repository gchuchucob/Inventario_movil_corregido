import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Customer } from '../../types';
import {
  X,
  Search,
  UserPlus,
  Star,
  Phone,
  Building,
} from 'lucide-react';

interface CustomerSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CustomerSelectModal: React.FC<CustomerSelectModalProps> = ({ isOpen, onClose }) => {
  const { customers, selectedCustomer, setSelectedCustomer, addCustomer, storeProfile } = useStore();
  const [search, setSearch] = useState('');
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  // New customer form state
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newTaxId, setNewTaxId] = useState('');

  const resetForm = () => {
    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setNewTaxId('');
  };

  const handleClose = () => {
    setSearch('');
    setIsCreatingNew(false);
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  const filteredCustomers = customers.filter(
    c => c.name.toLowerCase().includes(search.toLowerCase()) ||
         (c.phone ?? '').includes(search) ||
         (c.email && c.email.toLowerCase().includes(search.toLowerCase()))
  );

  const handleSelect = (customer: Customer) => {
    setSelectedCustomer(customer);
    handleClose();
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const created = addCustomer({
      name: newName.trim(),
      email: newEmail.trim(),
      phone: newPhone.trim(),
      taxId: newTaxId.trim().toUpperCase() || undefined,
    });

    setSelectedCustomer(created);
    handleClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 select-none">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto border border-slate-200">
        {/* Top Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Directorio de Clientes</h3>
            <p className="text-xs text-slate-500">Asocia la venta a un cliente para acumular puntos</p>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">
          {!isCreatingNew ? (
            <div className="space-y-4">
              {/* Search Bar & Create Button */}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por nombre, teléfono o correo..."
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <button
                  onClick={() => setIsCreatingNew(true)}
                  className="px-3 py-2 bg-sky-50 text-sky-700 hover:bg-[#0284C7] hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-sky-200 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Nuevo</span>
                </button>
              </div>

              {/* Customers List */}
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {filteredCustomers.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 text-xs">
                    No se encontraron clientes coincidentes.
                  </div>
                ) : (
                  filteredCustomers.map((cust) => {
                    const isSelected = selectedCustomer?.id === cust.id;
                    return (
                      <div
                        key={cust.id}
                        onClick={() => handleSelect(cust)}
                        className={`p-3 flex items-center justify-between cursor-pointer transition-colors ${
                          isSelected ? 'bg-sky-50 border-l-4 border-[#0284C7]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-slate-900 truncate">
                              {cust.name}
                            </span>
                            {isSelected && (
                              <span className="px-1.5 py-0.5 bg-[#0284C7] text-white text-[10px] rounded font-bold">
                                Asignado
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                            {cust.phone && cust.phone !== 'N/A' && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400" />
                                {cust.phone}
                              </span>
                            )}
                            {cust.taxId && (
                              <span className="flex items-center gap-1 font-mono text-[10px]">
                                <Building className="w-3 h-3 text-slate-400" />
                                {cust.taxId}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Loyalty info */}
                        <div className="text-right shrink-0">
                          <div className="flex items-center justify-end gap-1 text-xs font-bold text-amber-600">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            <span>{cust.loyaltyPoints} pts</span>
                          </div>
                          <div className="text-[10px] text-slate-400 tabular-nums">
                            Compras: {storeProfile.currencySymbol}{cust.totalSpent.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* New Customer Form */
            <form onSubmit={handleCreateCustomer} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. Roberto Morales"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+52 55..."
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Identificación fiscal (opcional)
                  </label>
                  <input
                    type="text"
                    value={newTaxId}
                    onChange={(e) => setNewTaxId(e.target.value)}
                    placeholder="Cédula, RUC o NIF"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 uppercase font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="cliente@ejemplo.com"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="px-3 py-1.5 text-xs border border-slate-300 text-slate-600 rounded-lg hover:bg-slate-100"
                >
                  Regresar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold rounded-lg shadow-sm"
                >
                  Registrar y Asignar
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
