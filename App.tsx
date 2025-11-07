import React, { useState, useEffect, useRef } from 'react';
import { Decision, Soul, Report, View, SoulStatus, OutreachEntry, Evangelist, Availability } from './types';
import { HomeIcon, UsersIcon, FileTextIcon, PlusIcon, BotIcon, PrintIcon, ClockIcon, EditIcon, TrashIcon, LogOutIcon, CalendarCheck2Icon, MailIcon, WhatsappIcon, PhoneCallIcon, TargetIcon } from './components/icons';
import { LiveAssistant } from './components/LiveAssistant';
import { getAllSouls, getSoulById, saveSoul, deleteSoul, getAllReports, getReportById, saveReport, deleteReport, getEvangelistProfile, getAllEvangelists, saveEvangelistAvailability } from './services/dbService';
import { auth } from './services/firebaseClient';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { AuthPage } from './components/AuthPage';
import { NavItem, Spinner, StatCard } from './components/common'; // Import NavItem, Spinner, and StatCard from common
import { EvangelistMultiSelect } from './components/EvangelistSelection'; // Import EvangelistMultiSelect
import { onSnapshot, collection, query, orderBy, where, doc, deleteDoc } from 'firebase/firestore'; // Import Firestore utilities for real-time updates and deleteDoc
import { db } from './services/firebaseClient';


// --- New View Components ---

const EvangelistsListView: React.FC<{ setView: (view: View) => void; currentUserUid: string | null }> = ({ setView, currentUserUid }) => {
    const [evangelists, setEvangelists] = useState<Evangelist[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const evangelistsCollection = collection(db, 'evangelists');
        const q = query(evangelistsCollection, orderBy('fullName', 'asc'));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Evangelist));
            setEvangelists(data);
            setLoading(false);
        }, (error) => {
            console.error("Failed to fetch evangelists in real-time", error);
            setLoading(false);
        });

        return () => unsubscribe(); // Clean up the listener
    }, []);

    const handleCallEvangelist = (phoneNumber: string) => {
        // Change from WhatsApp to standard phone call
        const url = `tel:${phoneNumber}`;
        window.open(url, '_self'); // Use _self to open in the same tab/window for mobile
    };

    if (loading) return <Spinner />;

    return (
        <div className="space-y-8">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-white">Évangélistes Enregistrés</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {evangelists.length === 0 ? (
                    <p className="col-span-full text-center text-gray-500 dark:text-gray-400">Aucun évangéliste enregistré.</p>
                ) : (
                    evangelists.map(evangelist => (
                        <div key={evangelist.id} className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg flex flex-col justify-between">
                            <div>
                                <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">{evangelist.fullName}</h3>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Email: <span className="font-medium">{evangelist.email}</span></p>
                                <p className="text-sm text-gray-600 dark:text-gray-400">WhatsApp: <span className="font-medium">{evangelist.whatsappNumber}</span></p>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Adresse: <span className="font-medium">{evangelist.address}</span></p>
                            </div>
                            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                                {currentUserUid === evangelist.id ? (
                                    <button
                                        onClick={() => setView({ type: 'EVANGELIST_AVAILABILITY_FORM', evangelistId: evangelist.id })}
                                        className="text-blue-600 hover:text-blue-800 font-medium text-sm flex items-center mb-2"
                                    >
                                        <CalendarCheck2Icon className="w-4 h-4 mr-1" />
                                        Gérer ma Disponibilité
                                    </button>
                                ) : (
                                    <p className="text-gray-500 dark:text-gray-400 text-sm italic mb-2">
                                        <CalendarCheck2Icon className="w-4 h-4 mr-1 inline-block" />
                                        Disponibilité gérée par {evangelist.fullName}
                                    </p>
                                )}
                                {evangelist.availability && evangelist.lastAvailabilityUpdate && <EvangelistAvailabilityDisplay availability={evangelist.availability} lastUpdate={evangelist.lastAvailabilityUpdate} />}
                                {/* Hide call button for the current user */}
                                {evangelist.id !== currentUserUid && (
                                    <button
                                        onClick={() => handleCallEvangelist(evangelist.whatsappNumber)}
                                        className="mt-3 bg-green-500 text-white px-4 py-2 rounded-lg flex items-center font-semibold text-sm shadow-md hover:bg-green-600 transition-all duration-200"
                                    >
                                        <PhoneCallIcon className="w-4 h-4 mr-2" />
                                        Appeler
                                    </button>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

const EvangelistAvailabilityForm: React.FC<{ evangelistId: string; setView: (view: View) => void; currentUserUid: string }> = ({ evangelistId, setView, currentUserUid }) => {
    const [evangelist, setEvangelist] = useState<Evangelist | null>(null);
    const [loading, setLoading] = useState(true);
    const [availability, setAvailability] = useState<Availability>({
        monday: false, tuesday: false, wednesday: false, thursday: false,
        friday: false, saturday: false, sunday: false
    });

    useEffect(() => {
        if (evangelistId !== currentUserUid) {
            alert("Vous n'êtes pas autorisé à modifier la disponibilité d'un autre évangéliste.");
            setView({ type: 'EVANGELISTS_LIST' });
            return;
        }

        const fetchEvangelist = async () => {
            setLoading(true);
            try {
                const fetchedEvangelist = await getEvangelistProfile(evangelistId);
                if (fetchedEvangelist) {
                    setEvangelist(fetchedEvangelist);
                    if (fetchedEvangelist.availability) {
                        setAvailability(fetchedEvangelist.availability);
                    }
                }
            } catch (error) {
                console.error("Failed to fetch evangelist profile", error);
            } finally {
                setLoading(false);
            }
        };
        fetchEvangelist();
    }, [evangelistId, setView, currentUserUid]);

    const handleCheckboxChange = (day: keyof Availability) => {
        setAvailability(prev => ({ ...prev, [day]: !prev[day] }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await saveEvangelistAvailability(evangelistId, availability);
            alert("Disponibilité mise à jour avec succès !");
            setView({ type: 'EVANGELISTS_LIST' });
        } catch (error) {
            console.error("Error saving availability", error);
            alert("Échec de la mise à jour de la disponibilité.");
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <Spinner />;
    if (!evangelist) return <p>Évangéliste non trouvé.</p>;
    if (evangelistId !== currentUserUid) return null; // Should be handled by the alert, but as a safeguard

    const daysOfWeek = [
        { key: 'monday', label: 'Lundi' },
        { key: 'tuesday', label: 'Mardi' },
        { key: 'wednesday', label: 'Mercredi' },
        { key: 'thursday', label: 'Jeudi' },
        { key: 'friday', label: 'Vendredi' },
        { key: 'saturday', label: 'Samedi' },
        { key: 'sunday', label: 'Dimanche' },
    ] as const;

    return (
        <div className="max-w-2xl mx-auto">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-white mb-8">Disponibilité de {evangelist.fullName}</h2>
            <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-lg space-y-6">
                <div>
                    <p className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Sélectionnez les jours où l'évangéliste est disponible :</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {daysOfWeek.map(day => (
                            <div key={day.key} className="flex items-center">
                                <input
                                    type="checkbox"
                                    id={day.key}
                                    checked={availability[day.key]}
                                    onChange={() => handleCheckboxChange(day.key)}
                                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                />
                                <label htmlFor={day.key} className="ml-2 block text-sm text-gray-900 dark:text-gray-100">
                                    {day.label}
                                </label>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="flex justify-end space-x-4">
                    <button type="button" onClick={() => setView({ type: 'EVANGELISTS_LIST' })} className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-slate-600 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-slate-500">Annuler</button>
                    <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold shadow-md hover:bg-blue-700">Enregistrer</button>
                </div>
            </form>
        </div>
    );
};

const EvangelistAvailabilityDisplay: React.FC<{ availability: Availability; lastUpdate: string }> = ({ availability, lastUpdate }) => {
    const lastUpdateDate = new Date(lastUpdate);
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const isOutdated = lastUpdateDate < oneWeekAgo;

    const daysOfWeek = [
        { key: 'monday', label: 'Lun' },
        { key: 'tuesday', label: 'Mar' },
        { key: 'wednesday', label: 'Mer' },
        { key: 'thursday', label: 'Jeu' },
        { key: 'friday', label: 'Ven' },
        { key: 'saturday', label: 'Sam' },
        { key: 'sunday', label: 'Dim' },
    ] as const;

    const availableDays = daysOfWeek
        .filter(day => availability[day.key])
        .map(day => day.label);

    return (
        <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            <p className="font-semibold">Disponibilité:</p>
            {isOutdated ? (
                <p className="text-red-500 dark:text-red-400 font-bold">À mettre à jour (dernière mise à jour: {lastUpdateDate.toLocaleDateString()})</p>
            ) : availableDays.length > 0 ? (
                <p>{availableDays.join(', ')}</p>
            ) : (
                <p>Non renseigné</p>
            )}
        </div>
    );
};


// --- Main App Component ---

const App: React.FC = () => {
    const [view, setView] = useState<View>({ type: 'DASHBOARD' });
    const [isAssistantOpen, setIsAssistantOpen] = useState(false);
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [evangelistProfile, setEvangelistProfile] = useState<Evangelist | null>(null);
    const [loadingAuth, setLoadingAuth] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                setCurrentUser(user);
                // Fetch evangelist profile from Firestore
                const profile = await getEvangelistProfile(user.uid);
                setEvangelistProfile(profile);
                // Optionally redirect to dashboard if user was on auth page
                if (!profile) {
                    console.warn("User is authenticated but no evangelist profile found for UID:", user.uid);
                    // Handle case where user is authenticated but profile is missing (e.g., redirect to profile creation if not done during registration)
                }
            } else {
                setCurrentUser(null);
                setEvangelistProfile(null);
            }
            setLoadingAuth(false);
        });
        return () => unsubscribe();
    }, []);

    const handleLogout = async () => {
        setLoadingAuth(true);
        try {
            await signOut(auth);
            setView({ type: 'DASHBOARD' }); // Reset view after logout
        } catch (error) {
            console.error("Error logging out:", error);
            alert("Erreur lors de la déconnexion.");
        } finally {
            setLoadingAuth(false);
        }
    };
    
    // Fix: onAuthSuccess now directly handles successful authentication by re-evaluating the auth state.
    const handleAuthSuccess = () => {
        // Force re-evaluation of auth state. onAuthStateChanged listener will catch the change.
        setLoadingAuth(true); // Temporarily set loading to true to show spinner while re-fetching user data
    };

    const handleDeleteAccount = async () => {
        if (!currentUser) return;

        const confirmation = window.confirm(
            "Êtes-vous sûr de vouloir supprimer votre compte ? Cette action est irréversible et supprimera toutes vos données d'évangéliste."
        );
        if (!confirmation) return;

        setLoadingAuth(true); // Show spinner for the entire app during deletion
        try {
            // Delete evangelist profile from Firestore
            const evangelistDocRef = doc(db, 'evangelists', currentUser.uid);
            await deleteDoc(evangelistDocRef);

            // Delete user from Firebase Authentication
            await currentUser.delete();

            alert("Votre compte a été supprimé avec succès.");
            // Logout and reset state
            handleLogout();
        } catch (error: any) {
            console.error("Error deleting account:", error);
            if (error.code === 'auth/requires-recent-login') {
                alert(
                    "Pour des raisons de sécurité, veuillez vous déconnecter, puis vous reconnecter et réessayer de supprimer votre compte. (Reconnexion requise)"
                );
            } else {
                alert(`Erreur lors de la suppression du compte: ${error.message || 'Une erreur inconnue est survenue.'}`);
            }
        } finally {
            setLoadingAuth(false); // Hide spinner
        }
    };


    if (loadingAuth) {
        return <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-900"><Spinner /></div>;
    }

    if (!currentUser) {
        return <AuthPage onAuthSuccess={handleAuthSuccess} />; // onAuthSuccess will be triggered by AuthPage
    }

    const renderView = () => {
        switch (view.type) {
            case 'DASHBOARD':
                return <DashboardView setView={setView} />;
            case 'REPORTS_LIST':
                return <ReportsListView setView={setView} />;
            case 'SOULS_LIST':
                return <SoulsListView setView={setView} />;
            case 'REPORT_FORM':
                return <ReportFormView reportId={view.reportId} setView={setView} />;
            case 'SOUL_FORM':
                return <SoulFormView soulId={view.soulId} setView={setView} />;
            case 'REPORT_DETAIL':
                 return <ReportDetailView reportId={view.reportId} setView={setView} />;
            case 'SOUL_DETAIL':
                return <SoulDetailView soulId={view.soulId} setView={setView}/>;
            case 'EVANGELISTS_LIST':
                return <EvangelistsListView setView={setView} currentUserUid={currentUser.uid} />;
            case 'EVANGELIST_AVAILABILITY_FORM':
                return <EvangelistAvailabilityForm evangelistId={view.evangelistId} setView={setView} currentUserUid={currentUser.uid} />;
            default:
                return <DashboardView setView={setView} />;
        }
    };

    return (
        <div className="min-h-screen flex flex-col md:flex-row text-gray-800 dark:text-gray-200 bg-slate-100 dark:bg-slate-900">
            <aside className="w-full md:w-64 bg-white dark:bg-slate-800 p-4 md:p-6 flex-shrink-0 md:flex md:flex-col shadow-2xl z-10 no-print">
                <div className="flex items-center mb-10">
                    <TargetIcon className="w-9 h-9 text-blue-600 dark:text-blue-400 mr-3" />
                    <h1 className="text-3xl font-bold text-blue-600 dark:text-blue-400">SUIVIS PRO</h1>
                </div>
                <nav className="space-y-3 flex-grow">
                    <NavItem icon={<HomeIcon className="w-6 h-6" />} label="Tableau de Bord" isActive={view.type === 'DASHBOARD'} onClick={() => setView({ type: 'DASHBOARD' })} />
                    <NavItem icon={<FileTextIcon className="w-6 h-6" />} label="Rapports" isActive={view.type.startsWith('REPORT')} onClick={() => setView({ type: 'REPORTS_LIST' })} />
                    <NavItem icon={<UsersIcon className="w-6 h-6" />} label="Âmes" isActive={view.type.startsWith('SOUL')} onClick={() => setView({ type: 'SOULS_LIST' })} />
                    <NavItem icon={<UsersIcon className="w-6 h-6" />} label="Évangélistes" isActive={view.type === 'EVANGELISTS_LIST'} onClick={() => setView({ type: 'EVANGELISTS_LIST' })} />
                </nav>
                <div className="mt-auto pt-6 border-t border-gray-200 dark:border-slate-700">
                    {evangelistProfile && (
                        <div className="text-center mb-4 text-sm text-gray-600 dark:text-gray-400">
                            Connecté en tant que: <br/>
                            <span className="font-semibold text-gray-800 dark:text-white">{evangelistProfile.fullName}</span>
                        </div>
                    )}
                    {currentUser && (
                        <button
                            onClick={handleDeleteAccount}
                            className="flex items-center w-full px-4 py-3 text-sm font-medium rounded-lg text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900 transition-colors duration-150 mb-2"
                        >
                            <TrashIcon className="w-6 h-6" />
                            <span className="ml-4 font-semibold">Supprimer mon compte</span>
                        </button>
                    )}
                    <button
                        onClick={handleLogout}
                        className="flex items-center w-full px-4 py-3 text-sm font-medium rounded-lg text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900 transition-colors duration-150"
                    >
                        <LogOutIcon className="w-6 h-6" />
                        <span className="ml-4 font-semibold">Se déconnecter</span>
                    </button>
                </div>
            </aside>
            
            <main className="flex-1 p-4 sm:p-6 lg:p-10 overflow-auto">
                {renderView()}
            </main>

            <button
              onClick={() => setIsAssistantOpen(true)}
              className="fixed bottom-8 right-8 bg-purple-600 text-white p-4 rounded-full shadow-lg hover:bg-purple-700 transition-all duration-300 transform hover:scale-110 focus:outline-none focus:ring-4 focus:ring-purple-400 dark:focus:ring-purple-800 z-40 no-print"
              aria-label="Ouvrir l'assistant vocal"
            >
              <BotIcon className="w-8 h-8" />
            </button>
            {isAssistantOpen && <LiveAssistant onClose={() => setIsAssistantOpen(false)} />}
        </div>
    );
};

// --- View Components ---

const DashboardView: React.FC<{ setView: (view: View) => void; }> = ({ setView }) => {
    const [reports, setReports] = useState<Report[]>([]);
    const [souls, setSouls] = useState<Soul[]>([]);
    const [evangelists, setEvangelists] = useState<Evangelist[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [reportsData, soulsData, evangelistsData] = await Promise.all([getAllReports(), getAllSouls(), getAllEvangelists()]);
                setReports(reportsData);
                setSouls(soulsData);
                setEvangelists(evangelistsData);
            } catch (error) {
                console.error("Failed to fetch dashboard data", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    if (loading) return <Spinner />;

    const totalAccepted = souls.filter(s => s.decision === Decision.Accepted).length;
    
    // Calculate recent decisions (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentAcceptedDecisions = souls.filter(s => 
        s.decision === Decision.Accepted && new Date(s.createdAt) >= sevenDaysAgo
    ).length;

    const recentReports = reports.map(r => ({ type: 'report' as const, data: r, date: new Date(r.date) }));
    const recentSouls = souls.map(s => ({ type: 'soul' as const, data: s, date: new Date(s.createdAt) }));
    const recentActivity = [...recentReports, ...recentSouls]
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .slice(0, 5);
    
    return (
        <div className="space-y-10">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-white">Tableau de Bord</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <StatCard title="Total des Rapports" value={reports.length} icon={<FileTextIcon className="w-8 h-8 text-blue-500" />} />
                <StatCard title="Total des Âmes" value={souls.length} icon={<UsersIcon className="w-8 h-8 text-green-500" />} />
                <StatCard title="Nouvelles Décisions" value={totalAccepted} icon={<PlusIcon className="w-8 h-8 text-purple-500" />} />
                <StatCard title="Décisions acceptées (7 jours)" value={recentAcceptedDecisions} icon={<CalendarCheck2Icon className="w-8 h-8 text-teal-500" />} />
                <StatCard title="Évangélistes enregistrés" value={evangelists.length} icon={<UsersIcon className="w-8 h-8 text-orange-500" />} />
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg">
                <h3 className="text-2xl font-bold mb-4">Activités Récentes</h3>
                <div className="space-y-4">
                    {recentActivity.length > 0 ? recentActivity.map((activity, index) => (
                        <div key={index} className="flex items-center p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                            <div className={`p-2 rounded-full mr-4 ${activity.type === 'report' ? 'bg-blue-100 dark:bg-blue-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                {activity.type === 'report' ? <FileTextIcon className="w-5 h-5 text-blue-500"/> : <UsersIcon className="w-5 h-5 text-green-500"/>}
                            </div>
                            <div className="flex-grow">
                                {activity.type === 'report' ? (
                                    <p>Nouveau rapport par <strong>{activity.data.evangelists.join(', ')}</strong></p>
                                ) : (
                                    <p>Nouvelle âme ajoutée: <strong>{activity.data.fullName}</strong></p>
                                )}
                                <p className="text-xs text-gray-500 dark:text-gray-400">{new Date(activity.date).toLocaleString('fr-FR')}</p>
                            </div>
                            <button onClick={() => setView(activity.type === 'report' ? {type: 'REPORT_DETAIL', reportId: activity.data.id} : {type: 'SOUL_DETAIL', soulId: activity.data.id})} className="text-sm text-blue-500 hover:underline">
                                Voir
                            </button>
                        </div>
                    )) : <p>Aucune activité recente.</p>}
                </div>
            </div>
        </div>
    );
};

const ReportsListView: React.FC<{ setView: (view: View) => void; }> = ({ setView }) => {
    const [reports, setReports] = useState<Report[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchReports = async () => {
            setLoading(true);
            try {
                const data = await getAllReports();
                setReports(data);
            } catch (error) {
                console.error("Failed to fetch reports", error);
            } finally {
                setLoading(false);
            }
        };
        fetchReports();
    }, []);

    return (
    <div className="space-y-8">
        <div className="flex justify-between items-center">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-white">Rapports d'Évangélisation</h2>
            <button onClick={() => setView({ type: 'REPORT_FORM' })} className="bg-blue-600 text-white px-5 py-3 rounded-lg flex items-center font-semibold shadow-md hover:bg-blue-700 transition-all duration-200">
                <PlusIcon className="w-5 h-5 mr-2"/> Nouveau Rapport
            </button>
        </div>
        {loading ? <Spinner /> : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                {reports.length === 0 && <p className="col-span-full">Aucun rapport. Cliquez sur 'Nouveau Rapport' pour commencer.</p>}
                {reports.map(report => (
                    <div key={report.id} className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg cursor-pointer hover:shadow-2xl hover:-translate-y-1 transition-all duration-300" onClick={() => setView({type: 'REPORT_DETAIL', reportId: report.id})}>
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-bold text-xl text-slate-800 dark:text-white">{new Date(report.date).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Par: {report.evangelists.join(', ')}</p>
                            </div>
                            <span className="text-sm font-semibold bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-3 py-1 rounded-full">{report.outreachEntries.length} rencontres</span>
                        </div>
                    </div>
                ))}
            </div>
        )}
    </div>
    );
};

const SoulsListView: React.FC<{ setView: (view: View) => void }> = ({ setView }) => {
    const [souls, setSouls] = useState<Soul[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [decisionFilter, setDecisionFilter] = useState('all');
    const [sortBy, setSortBy] = useState('recent'); // 'recent' or 'name'

    useEffect(() => {
        const fetchSouls = async () => {
            setLoading(true);
            try {
                const data = await getAllSouls();
                setSouls(data);
            } catch (error) {
                console.error("Failed to fetch souls", error);
            } finally {
                setLoading(false);
            }
        };
        fetchSouls();
    }, []);
    
    const filteredAndSortedSouls = souls
        .filter(soul => {
            const term = searchTerm.toLowerCase();
            const nameMatch = soul.fullName.toLowerCase().includes(term);
            const addressMatch = soul.address.toLowerCase().includes(term);
            const decisionMatch = decisionFilter === 'all' || soul.decision === decisionFilter;
            
            return (nameMatch || addressMatch) && decisionMatch;
        })
        .sort((a, b) => {
            if (sortBy === 'name') {
                return a.fullName.localeCompare(b.fullName);
            }
            // Default to recent
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });

    return (
     <div className="space-y-8">
        <div className="flex justify-between items-center">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-white">Âmes Enregistrées</h2>
            <button onClick={() => setView({ type: 'SOUL_FORM' })} className="bg-blue-600 text-white px-5 py-3 rounded-lg flex items-center font-semibold shadow-md hover:bg-blue-700 transition-all duration-200">
                <PlusIcon className="w-5 h-5 mr-2"/> Nouvelle Âme
            </button>
        </div>

        <div className="flex flex-col md:flex-row gap-4 p-4 bg-white dark:bg-slate-800/50 rounded-xl shadow-md">
            <div className="flex-grow">
                <label htmlFor="search" className="sr-only">Rechercher par nom ou avenue</label>
                <input
                    id="search"
                    type="text"
                    placeholder="Rechercher par nom ou avenue..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full px-4 py-2 bg-slate-100 dark:bg-slate-700 border border-transparent rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>
            <div className="flex-shrink-0 w-full md:w-auto">
                <label htmlFor="decision-filter" className="sr-only">Filtrer par décision</label>
                <select
                    id="decision-filter"
                    value={decisionFilter}
                    onChange={e => setDecisionFilter(e.target.value)}
                    className="w-full px-4 py-2 bg-slate-100 dark:bg-slate-700 border border-transparent rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                >
                    <option value="all">Toutes les décisions</option>
                    {Object.values(Decision).map(d => <option key={d} value={d}>{d}</option>)}
                </select>
            </div>
            <div className="flex-shrink-0 w-full md:w-auto">
                <label htmlFor="sort-by" className="sr-only">Trier par</label>
                <select
                    id="sort-by"
                    value={sortBy}
                    onChange={e => setSortBy(e.target.value)}
                    className="w-full px-4 py-2 bg-slate-100 dark:bg-slate-700 border border-transparent rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                >
                    <option value="recent">Plus récents</option>
                    <option value="name">Nom (A-Z)</option>
                </select>
            </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg overflow-hidden">
           <div className="overflow-x-auto">
                {loading ? <Spinner /> : (
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700">
                            <tr>
                                <th className="p-4 font-semibold text-sm">Nom Complet</th>
                                <th className="p-4 font-semibold text-sm">Adresse</th>
                                <th className="p-4 font-semibold text-sm">Téléphone</th>
                                <th className="p-4 font-semibold text-sm">Décision</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredAndSortedSouls.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="p-8 text-center text-gray-500 dark:text-gray-400">
                                        {souls.length === 0 ? "Aucune âme enregistrée. Cliquez sur 'Nouvelle Âme' pour commencer." : "Aucun résultat trouvé pour vos filtres."}
                                    </td>
                                </tr>
                            ) : (
                                filteredAndSortedSouls.map(soul => (
                                <tr key={soul.id} onClick={() => setView({ type: 'SOUL_DETAIL', soulId: soul.id })} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/50 cursor-pointer transition-colors duration-150">
                                    <td className="p-4 font-medium text-slate-800 dark:text-white">{soul.fullName}</td>
                                    <td className="p-4 text-sm text-gray-600 dark:text-gray-400">{soul.address}</td>
                                    <td className="p-4 text-sm text-gray-600 dark:text-gray-400">{soul.phone}</td>
                                    <td className="p-4 text-sm">
                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                        soul.decision === Decision.Accepted ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                                        soul.decision === Decision.AlreadyAccepted ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' :
                                        'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                                    }`}>
                                        {soul.decision}
                                    </span>
                                    </td>
                                </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                )}
           </div>
        </div>
    </div>
    );
};


const ReportFormView: React.FC<{ reportId?: string; setView: (view: View) => void; }> = ({ reportId, setView }) => {
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [evangelists, setEvangelists] = useState<string[]>([]); // Changed to string[]
    const [outreachEntries, setOutreachEntries] = useState<OutreachEntry[]>([{ soulId: '', status: SoulStatus.Met, story: '' }]);
    const [generalComment, setGeneralComment] = useState('');
    const [allSouls, setAllSouls] = useState<Soul[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const soulsData = await getAllSouls();
                setAllSouls(soulsData);
                if (reportId) {
                    const reportData = await getReportById(reportId);
                    if (reportData) {
                        setDate(new Date(reportData.date).toISOString().split('T')[0]);
                        setEvangelists(reportData.evangelists); // Direct assignment
                        setOutreachEntries(reportData.outreachEntries);
                        setGeneralComment(reportData.generalComment);
                    }
                }
            } catch (error) {
                console.error("Error fetching data for report form", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [reportId]);
    
    const handleEntryChange = (index: number, field: keyof OutreachEntry, value: string) => {
        const newEntries = [...outreachEntries];
        newEntries[index] = { ...newEntries[index], [field]: value };
        setOutreachEntries(newEntries);
    };

    const addEntry = () => setOutreachEntries([...outreachEntries, { soulId: '', status: SoulStatus.Met, story: '' }]);
    const removeEntry = (index: number) => setOutreachEntries(outreachEntries.filter((_, i) => i !== index));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!date || evangelists.length === 0) { // Check for empty array
            alert("Veuillez remplir la date et sélectionner au moins un évangéliste.");
            return;
        }
        const report: Partial<Report> = {
            id: reportId,
            date: new Date(date).toISOString(),
            evangelists: evangelists.filter(Boolean), // Ensure no empty strings
            outreachEntries: outreachEntries.filter(e => e.soulId),
            generalComment
        };
        try {
            await saveReport(report);
            setView({ type: 'REPORTS_LIST' });
        } catch (error) {
            alert("Échec de l'enregistrement du rapport.");
        }
    };
    
    if (loading) return <Spinner />;

    return (
        <div className="max-w-4xl mx-auto">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-white mb-8">{reportId ? 'Modifier' : 'Nouveau'} Rapport</h2>
            <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-lg space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label htmlFor="date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Date</label>
                        <input type="date" id="date" value={date} onChange={e => setDate(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"/>
                    </div>
                    <div>
                        <EvangelistMultiSelect selectedEvangelists={evangelists} onChange={setEvangelists} />
                    </div>
                </div>

                <div className="space-y-4">
                    <h3 className="text-xl font-semibold">Rencontres</h3>
                    {outreachEntries.map((entry, index) => (
                        <div key={index} className="p-4 border border-gray-200 dark:border-slate-700 rounded-lg space-y-3 relative">
                            {outreachEntries.length > 1 && (
                                <button type="button" onClick={() => removeEntry(index)} className="absolute top-2 right-2 text-red-500 hover:text-red-700">&times;</button>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium">Âme</label>
                                    <select value={entry.soulId} onChange={e => handleEntryChange(index, 'soulId', e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500">
                                        <option value="">Sélectionner une âme</option>
                                        {allSouls.map(soul => <option key={soul.id} value={soul.id}>{soul.fullName}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium">Statut</label>
                                    <select value={entry.status} onChange={e => handleEntryChange(index, 'status', e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500">
                                        {Object.values(SoulStatus).map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium">Partage / Histoire</label>
                                <textarea value={entry.story} onChange={e => handleEntryChange(index, 'story', e.target.value)} rows={3} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"></textarea>
                            </div>
                        </div>
                    ))}
                    <button type="button" onClick={addEntry} className="text-blue-600 hover:text-blue-800 font-medium text-sm">+ Ajouter une rencontre</button>
                </div>
                
                <div>
                    <label htmlFor="generalComment" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Commentaire Général</label>
                    <textarea id="generalComment" value={generalComment} onChange={e => setGeneralComment(e.target.value)} rows={4} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"></textarea>
                </div>
                <div className="flex justify-end space-x-4">
                    <button type="button" onClick={() => setView({ type: 'REPORTS_LIST' })} className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-slate-600 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-slate-500">Annuler</button>
                    <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold shadow-md hover:bg-blue-700">Enregistrer</button>
                </div>
            </form>
        </div>
    );
};


const SoulFormView: React.FC<{ soulId?: string; setView: (view: View) => void; }> = ({ soulId, setView }) => {
    const [fullName, setFullName] = useState('');
    const [address, setAddress] = useState('');
    const [phone, setPhone] = useState('');
    const [homeChurch, setHomeChurch] = useState('');
    const [decision, setDecision] = useState(Decision.NoPosition);
    const [loading, setLoading] = useState(!!soulId);
    const [existingSoul, setExistingSoul] = useState<Soul | null>(null);

    useEffect(() => {
        if (soulId) {
            const fetchSoul = async () => {
                setLoading(true);
                try {
                    const soulData = await getSoulById(soulId);
                    if (soulData) {
                        setExistingSoul(soulData);
                        setFullName(soulData.fullName);
                        setAddress(soulData.address);
                        setPhone(soulData.phone);
                        setHomeChurch(soulData.homeChurch);
                        setDecision(soulData.decision);
                    }
                } catch (error) {
                    console.error("Failed to fetch soul data", error);
                } finally {
                    setLoading(false);
                }
            };
            fetchSoul();
        }
    }, [soulId]);

    const onCancel = () => {
        if (soulId) {
            setView({type: 'SOUL_DETAIL', soulId: soulId});
        } else {
            setView({type: 'SOULS_LIST'});
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fullName || !address) {
            alert("Veuillez remplir le nom complet et l'adresse.");
            return;
        }
        const soul: Partial<Soul> = {
            id: soulId,
            createdAt: existingSoul?.createdAt,
            fullName,
            address,
            phone,
            homeChurch,
            decision
        };
        try {
            await saveSoul(soul);
            setView({ type: 'SOULS_LIST' });
        } catch (error: any) {
            alert(`Échec de l'enregistrement de l'âme: ${error.message || 'Une erreur inconnue est survenue.'}`);
        }
    };
    
    if (loading) return <Spinner />;

    return (
        <div className="max-w-2xl mx-auto">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-white mb-8">{soulId ? 'Modifier' : 'Nouvelle'} Âme</h2>
            <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-lg space-y-6">
                 <div>
                    <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Nom complet</label>
                    <input type="text" id="fullName" value={fullName} onChange={e => setFullName(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"/>
                </div>
                 <div>
                    <label htmlFor="address" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Adresse complète</label>
                    <input type="text" id="address" value={address} onChange={e => setAddress(e.target.value)} required className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"/>
                </div>
                 <div>
                    <label htmlFor="phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Numéro de téléphone</label>
                    <input type="tel" id="phone" value={phone} onChange={e => setPhone(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"/>
                </div>
                 <div>
                    <label htmlFor="homeChurch" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Église d'attache (si oui)</label>
                    <input type="text" id="homeChurch" value={homeChurch} onChange={e => setHomeChurch(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"/>
                </div>
                <div>
                    <label htmlFor="decision" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Décision</label>
                    <select id="decision" value={decision} onChange={e => setDecision(e.target.value as Decision)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500">
                        {Object.values(Decision).map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>
                <div className="flex justify-end space-x-4">
                    <button type="button" onClick={onCancel} className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-slate-600 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-slate-500">Annuler</button>
                    <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold shadow-md hover:bg-blue-700">Enregistrer</button>
                </div>
            </form>
        </div>
    );
};

const ReportDetailView: React.FC<{ reportId: string; setView: (view: View) => void; }> = ({ reportId, setView }) => {
    const reportRef = useRef<HTMLDivElement>(null);
    const [report, setReport] = useState<Report | null>(null);
    const [allSouls, setAllSouls] = useState<Soul[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [reportData, soulsData] = await Promise.all([getReportById(reportId), getAllSouls()]);
                setReport(reportData);
                setAllSouls(soulsData);
            } catch (error) {
                console.error("Failed to fetch report details", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [reportId]);

    const getSoulName = (soulId: string) => allSouls.find(s => s.id === soulId)?.fullName || 'Inconnu';
    
    const handlePrint = () => {
        console.log("Attempting to print report.");
        window.print();
    };

    const handleDelete = async () => {
        if (window.confirm("Êtes-vous sûr de vouloir supprimer ce rapport ? Cette action est irréversible.")) {
            console.log("Attempting to delete report with ID:", reportId);
            try {
                await deleteReport(reportId);
                alert("Rapport supprimé avec succès.");
                setView({ type: 'REPORTS_LIST' });
            } catch (error) {
                console.error("Error during report deletion:", error);
                alert("Échec de la suppression du rapport. Veuillez vérifier la console pour plus de détails.");
            }
        }
    };
    
    if (loading) return <Spinner />;
    if (!report) return <p>Rapport non trouvé.</p>;

    return (
        <div>
            <div className="flex justify-between items-center mb-8 no-print">
                 <h2 className="text-4xl font-bold text-slate-800 dark:text-white">Détail du Rapport</h2>
                 <div className="flex items-center space-x-3">
                     <button onClick={() => setView({type: 'REPORT_FORM', reportId: report.id})} className="bg-yellow-500 text-white px-4 py-2 rounded-lg flex items-center font-semibold shadow-md hover:bg-yellow-600 transition-colors">
                         <EditIcon className="w-5 h-5 mr-2"/> Modifier
                     </button>
                     <button onClick={handleDelete} className="bg-red-600 text-white px-4 py-2 rounded-lg flex items-center font-semibold shadow-md hover:bg-red-700 transition-colors">
                         <TrashIcon className="w-5 h-5 mr-2"/> Supprimer
                     </button>
                     <button onClick={handlePrint} className="bg-gray-600 text-white px-4 py-2 rounded-lg flex items-center font-semibold shadow-md hover:bg-gray-700 transition-colors">
                         <PrintIcon className="w-5 h-5 mr-2"/> Imprimer
                     </button>
                 </div>
            </div>
            <div ref={reportRef} className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-lg space-y-8 print-content">
                <div className="print-header border-b dark:border-slate-700 pb-6">
                    <h1 className="text-2xl font-bold">Rapport d'Évangélisation</h1>
                    <p className="text-gray-500 dark:text-gray-400">
                        Date: <span className="font-semibold">{new Date(report.date).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span><br/>
                        Évangélistes: <span className="font-semibold">{report.evangelists.join(', ')}</span>
                    </p>
                </div>
                
                <div>
                    <h4 className="text-xl font-semibold mb-4 print-section-title">Rencontres Individuelles</h4>
                    <div className="space-y-4">
                        {report.outreachEntries.map(entry => {
                            const soul = allSouls.find(s => s.id === entry.soulId);
                            return (
                                <div key={entry.soulId} className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg print-entry">
                                    <div className="flex justify-between items-center">
                                        <p className="font-bold text-lg">{getSoulName(entry.soulId)}</p>
                                        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                                            entry.status === SoulStatus.Met ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                                            entry.status === SoulStatus.Absent ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                                            'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                        }`}>{entry.status}</span>
                                    </div>
                                    {soul && <p className="text-sm text-gray-500 dark:text-gray-400">{soul.address}</p>}
                                    {entry.story && <p className="mt-2 text-gray-700 dark:text-gray-300 italic story">"{entry.story}"</p>}
                                </div>
                            );
                        })}
                         {report.outreachEntries.length === 0 && <p>Aucune rencontre enregistrée pour ce rapport.</p>}
                    </div>
                </div>

                {report.generalComment && (
                    <div>
                        <h4 className="text-xl font-semibold mb-2 print-section-title">Commentaire Général</h4>
                        <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{report.generalComment}</p>
                    </div>
                )}
            </div>
        </div>
    );
};

const SoulDetailView: React.FC<{ soulId: string; setView: (view: View) => void; }> = ({ soulId, setView }) => {
    const [soul, setSoul] = useState<Soul | null>(null);
    const [reports, setReports] =useState<Report[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [soulData, reportsData] = await Promise.all([getSoulById(soulId), getAllReports()]);
                setSoul(soulData);
                setReports(reportsData);
            } catch(error) {
                console.error("Failed to fetch soul details", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [soulId]);
    
    const handleDelete = async () => {
        if (window.confirm("Êtes-vous sûr de vouloir supprimer cette âme ? Cette action est irréversible et affectera les rapports passés.")) {
            console.log("Attempting to delete soul with ID:", soulId);
            try {
                await deleteSoul(soulId);
                alert("Âme supprimée avec succès.");
                setView({ type: 'SOULS_LIST' });
            } catch (error) {
                console.error("Error during soul deletion:", error);
                alert("Échec de la suppression de l'âme. Veuillez vérifier la console pour plus de détails.");
            }
        }
    };
    
    if (loading) return <Spinner />;
    if (!soul) return <p>Âme non trouvée</p>;

    const soulHistory = reports
        .map(report => ({
            report,
            entry: report.outreachEntries.find(e => e.soulId === soul.id)
        }))
        .filter(item => item.entry)
        .sort((a,b) => new Date(b.report.date).getTime() - new Date(a.report.date).getTime());
        
    return (
        <div className="space-y-8">
             <div className="flex justify-between items-center">
                <h2 className="text-4xl font-bold text-slate-800 dark:text-white">{soul.fullName}</h2>
                 <div className="flex items-center space-x-3">
                     <button onClick={() => setView({type: 'SOUL_FORM', soulId: soul.id})} className="bg-yellow-500 text-white px-4 py-2 rounded-lg flex items-center font-semibold shadow-md hover:bg-yellow-600 transition-colors">
                         <EditIcon className="w-5 h-5 mr-2"/> Modifier
                     </button>
                     <button onClick={handleDelete} className="bg-red-600 text-white px-4 py-2 rounded-lg flex items-center font-semibold shadow-md hover:bg-red-700 transition-colors">
                         <TrashIcon className="w-5 h-5 mr-2"/> Supprimer
                     </button>
                </div>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-8">
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg">
                        <h3 className="text-2xl font-bold mb-4">Informations Personnelles</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div><p className="font-semibold">Adresse:</p><p>{soul.address}</p></div>
                            <div><p className="font-semibold">Téléphone:</p><p>{soul.phone || 'Non renseigné'}</p></div>
                            <div><p className="font-semibold">Église d'attache:</p><p>{soul.homeChurch || 'Non renseigné'}</p></div>
                            <div><p className="font-semibold">Décision:</p>
                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                    soul.decision === Decision.Accepted ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                                    soul.decision === Decision.AlreadyAccepted ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' :
                                    'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                                  }`}>{soul.decision}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg">
                        <h3 className="text-2xl font-bold mb-4 flex items-center"><ClockIcon className="w-6 h-6 mr-2"/> Historique Détaillé des Rencontres</h3>
                        <div className="space-y-4">
                            {soulHistory.length > 0 ? soulHistory.map(({report, entry}, index) => (
                                <div key={index} className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg border-l-4 border-blue-500">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <p className="font-bold text-blue-800 dark:text-blue-300">{new Date(report.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric'})}</p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">Rapport par: <span className="font-medium">{report.evangelists.join(', ')}</span></p>
                                        </div>
                                        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                                            entry!.status === SoulStatus.Met ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                                            entry!.status === SoulStatus.Absent ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                                            entry!.status === SoulStatus.Busy ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' : ''
                                        }`}>{entry!.status}</span>
                                    </div>
                                    {entry!.story && <p className="mt-3 text-sm text-gray-700 dark:text-gray-300 bg-slate-100 dark:bg-slate-800 p-3 rounded-md italic">"{entry!.story}"</p>}
                                </div>
                            )) : <p>Aucune rencontre enregistrée pour cette personne.</p>}
                        </div>
                    </div>
                </div>
                
                <div className="bg-white dark:bg-slate-800 p-2 rounded-xl shadow-lg h-96 lg:h-auto">
                     <iframe
                        title={`Map of ${soul.address}`}
                        width="100%"
                        height="100%"
                        style={{ border: 0, borderRadius: '0.75rem' }}
                        loading="lazy"
                        allowFullScreen
                        referrerPolicy="no-referrer-when-downgrade"
                        src={`https://www.google.com/maps?q=${encodeURIComponent(soul.address)}&output=embed`}>
                    </iframe>
                </div>
            </div>
        </div>
    );
};

export default App;