import { collection, getDocs, getDoc, doc, addDoc, setDoc, deleteDoc, query, orderBy, where } from 'firebase/firestore';
import { db } from './firebaseClient';
import { Soul, Report, Evangelist, Availability } from '../types'; // Import Evangelist and Availability interface

const soulsCollection = collection(db, 'souls');
const reportsCollection = collection(db, 'reports');
const evangelistsCollection = collection(db, 'evangelists'); // New collection for evangelist profiles

// --- Souls Service ---

export const getAllSouls = async (): Promise<Soul[]> => {
    const q = query(soulsCollection, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Soul));
};

export const getSoulById = async (id: string): Promise<Soul | null> => {
    const docRef = doc(db, 'souls', id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Soul;
    }
    return null;
};

export const saveSoul = async (soul: Partial<Soul>): Promise<void> => {
    const soulData = { ...soul };
    if (soulData.id) {
        // Update existing soul
        const docRef = doc(db, 'souls', soulData.id);
        delete soulData.id; // Firestore handles the ID, don't store it in the document body
        await setDoc(docRef, soulData, { merge: true });
    } else {
        // Add new soul - check for uniqueness
        const q = query(soulsCollection, where('fullName', '==', soulData.fullName));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
            throw new Error(`Une âme avec le nom complet "${soulData.fullName}" existe déjà.`);
        }

        delete soulData.id;
        if (!soulData.createdAt) {
          soulData.createdAt = new Date().toISOString();
        }
        await addDoc(soulsCollection, soulData);
    }
};

export const deleteSoul = async (id: string): Promise<void> => {
    try {
        const docRef = doc(db, 'souls', id);
        await deleteDoc(docRef);
        console.log(`Soul with ID ${id} deleted successfully.`);
    } catch (error) {
        console.error(`Error deleting soul with ID ${id}:`, error);
        throw new Error(`Failed to delete soul: ${error instanceof Error ? error.message : String(error)}`);
    }
};


// --- Reports Service ---

export const getAllReports = async (): Promise<Report[]> => {
    const q = query(reportsCollection, orderBy('date', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Report));
};

export const getReportById = async (id: string): Promise<Report | null> => {
    const docRef = doc(db, 'reports', id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Report;
    }
    return null;
};


export const saveReport = async (report: Partial<Report>): Promise<void> => {
    const reportData = { ...report };
    if (reportData.id) {
        const docRef = doc(db, 'reports', reportData.id);
        delete reportData.id;
        await setDoc(docRef, reportData, { merge: true });
    } else {
        delete reportData.id;
        await addDoc(reportsCollection, reportData);
    }
};

export const deleteReport = async (id: string): Promise<void> => {
    try {
        const docRef = doc(db, 'reports', id);
        await deleteDoc(docRef);
        console.log(`Report with ID ${id} deleted successfully.`);
    } catch (error) {
        console.error(`Error deleting report with ID ${id}:`, error);
        throw new Error(`Failed to delete report: ${error instanceof Error ? error.message : String(error)}`);
    }
};

// --- Evangelists Service ---

export const createEvangelistProfile = async (uid: string, data: Omit<Evangelist, 'id' | 'availability' | 'lastAvailabilityUpdate'>): Promise<void> => {
    // Check for fullName uniqueness among existing evangelists
    const q = query(evangelistsCollection, where('fullName', '==', data.fullName));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
        throw new Error(`Un évangéliste avec le nom complet "${data.fullName}" existe déjà.`);
    }

    const defaultAvailability: Availability = {
        monday: false, tuesday: false, wednesday: false, thursday: false,
        friday: false, saturday: false, sunday: false
    };
    const docRef = doc(db, 'evangelists', uid);
    await setDoc(docRef, { ...data, availability: defaultAvailability, lastAvailabilityUpdate: new Date().toISOString() });
    console.log(`Evangelist profile for ${uid} created/updated successfully.`);
};

export const getEvangelistProfile = async (uid: string): Promise<Evangelist | null> => {
    const docRef = doc(db, 'evangelists', uid);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Evangelist;
    }
    return null;
};

export const getAllEvangelists = async (): Promise<Evangelist[]> => {
    const q = query(evangelistsCollection, orderBy('fullName', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Evangelist));
};

export const saveEvangelistAvailability = async (evangelistId: string, availability: Availability): Promise<void> => {
    const docRef = doc(db, 'evangelists', evangelistId);
    await setDoc(docRef, { availability, lastAvailabilityUpdate: new Date().toISOString() }, { merge: true });
    console.log(`Evangelist availability for ${evangelistId} updated successfully.`);
};

export const verifyEvangelistEmailAndPhone = async (email: string, whatsappNumber: string): Promise<boolean> => {
    const q = query(evangelistsCollection, where('email', '==', email), where('whatsappNumber', '==', whatsappNumber));
    const snapshot = await getDocs(q);
    return !snapshot.empty;
};