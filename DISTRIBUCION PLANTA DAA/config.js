/**
 * Configuration for Personnel Distribution
 * Areas, Categories, and Colors
 */

const CONFIG = {
    CATEGORIES: {
        PRODUCCION: {
            name: 'PRODUCCIÓN',
            color: 'hsl(145, 63%, 49%)',
            lightColor: 'hsla(145, 63%, 49%, 0.15)',
            areas: [
                'Sala 1', 'Sala 2', 'Sala 3', 'Sala 4',
                'Empaque 1', 'Empaque 2', 'Empaque 3', 'Empaque 4',
                'Detector', 'Rotulador', 'Saneo', 'Maduración', 
                'Recepción', 'Maquinista', 'Oficina', 'Empleados'
            ]
        },
        CALIDAD: {
            name: 'CALIDAD',
            color: 'hsl(204, 70%, 53%)',
            lightColor: 'hsla(204, 70%, 53%, 0.15)',
            areas: ['Sup. Calidad', 'Insp. Calidad', 'BPM', 'Sanidad', 'Empleados']
        },
        OPERACIONES: {
            name: 'OPERACIONES',
            color: 'hsl(80, 60%, 35%)',
            lightColor: 'hsla(80, 60%, 35%, 0.15)',
            areas: ['Almacén Insumos', 'Almacén Jabas', 'Almacén PT', 'Lavandería', 'Codificado', 'Cámara', 'Empleados']
        },
        MANTENIMIENTO: {
            name: 'MANTENIMIENTO',
            color: 'hsl(210, 29%, 24%)',
            lightColor: 'hsla(210, 29%, 24%, 0.15)',
            areas: ['Ope. Mtto', 'Apoyo Mtto', 'Empleado']
        },
        GESTION_HUMANA: {
            name: 'GESTIÓN HUMANA',
            color: 'hsl(28, 80%, 52%)',
            lightColor: 'hsla(28, 80%, 52%, 0.15)',
            areas: ['SSGG', 'Loncherita', 'Empleados']
        }
    },
    PRODUCTS: ['-', 'Camote', 'Papa', 'Espárrago', 'Fruta', 'Otros'],
    ROLES: {
        ADMIN: 'admin',
        SUPERVISOR: 'supervisor',
        DATA_ENTRY: 'data_entry'
    },
    USERS: {
        'admin': { password: '123', role: 'ADMIN', name: 'Administrador Planta', area: 'ALL' },
        'produccion': { password: '123', role: 'AREA_USER', name: 'Usuario Producción', area: 'PRODUCCIÓN' },
        'calidad': { password: '123', role: 'AREA_USER', name: 'Usuario Calidad', area: 'CALIDAD' },
        'operaciones': { password: '123', role: 'AREA_USER', name: 'Usuario Operaciones', area: 'OPERACIONES' },
        'mantenimiento': { password: '123', role: 'AREA_USER', name: 'Usuario Mantenimiento', area: 'MANTENIMIENTO' },
        'gh': { password: '123', role: 'AREA_USER', name: 'Usuario G. Humana', area: 'GESTIÓN HUMANA' }
    },
    FIREBASE: {
        apiKey: "AIzaSyCxUNiJ_68jqm3DYf3_XxFzQXyC8rPAfas",
        authDomain: "distribucionplanta-e9f9c.firebaseapp.com",
        projectId: "distribucionplanta-e9f9c",
        storageBucket: "distribucionplanta-e9f9c.firebasestorage.app",
        messagingSenderId: "378083705215",
        appId: "1:378083705215:web:01662dd20a80cdebf7da4a",
        measurementId: "G-6W59KFJ4DY"
    }
};

export default CONFIG;
