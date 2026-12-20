import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js';
import { getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js';

// Configuración de Firebase
const firebaseConfig = {
    apiKey: "AIzaSyAqxBk2-ylLKAb77_FYAlTl3HyV7kdtdSQ",
    authDomain: "citas-medicas-de-una-clinica.firebaseapp.com",
    projectId: "citas-medicas-de-una-clinica",
    storageBucket: "citas-medicas-de-una-clinica.firebasestorage.app",
    messagingSenderId: "369622829616",
    appId: "1:369622829616:web:e220a3057664b45131fbf5",
    measurementId: "G-RHJ3L6BVH3"
};

// Inicialización de Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Función para cargar todas las penalizaciones
async function cargarPenalizaciones() {
    const penalizacionesTableBody = document.getElementById('penalizacionesTableBody');
    penalizacionesTableBody.innerHTML = ""; // Limpiar la tabla antes de actualizar los datos

    try {
        const querySnapshot = await getDocs(collection(db, "penalizaciones"));
        querySnapshot.forEach((docSnapshot) => {
            const data = docSnapshot.data();
            const fechaCancelacion = data.fechaCancelacion
                ? new Date(data.fechaCancelacion.seconds * 1000).toLocaleDateString()
                : "N/A";

            const row = `
                <tr>
                    <td>${data.usuario_penalizado}</td>
                    <td>${data.monto}</td>
                    <td>${data.motivo}</td>
                    <td>${data.estado}</td>
                    <td>${fechaCancelacion}</td>
                    <td>
                        <button class="btn btn-editar" data-id="${docSnapshot.id}">Cambiar Estado</button>
                        <button class="btn btn-eliminar" data-id="${docSnapshot.id}">Eliminar</button>
                    </td>
                </tr>
            `;
            penalizacionesTableBody.innerHTML += row;
        });
    } catch (error) {
        console.error("Error al obtener penalizaciones:", error);
    }
}

// Función para agregar una nueva penalización
async function agregarPenalizacion() {
    const usuario = document.getElementById("usuarioPenalizado").value;
    const monto = parseFloat(document.getElementById("monto").value);
    const motivo = document.getElementById("motivo").value;
    const estado = document.getElementById("estado").value;
    const fechaCancelacion = document.getElementById("fechaCancelacion").value;
    const idCita = document.getElementById("idCita").value;

    try {
        await addDoc(collection(db, "penalizaciones"), {
            usuario_penalizado: usuario,
            monto,
            motivo,
            estado,
            id_cita: idCita,
            fechaCancelacion: fechaCancelacion ? new Date(fechaCancelacion) : null
        });

        alert("Penalización agregada correctamente");
        cargarPenalizaciones();
    } catch (error) {
        console.error("Error al agregar penalización:", error);
    }
}

// Función para actualizar el estado de una penalización
async function actualizarEstado(id) {
    const nuevoEstado = prompt("Ingrese el nuevo estado (Pendiente, Pagada, Anulada):");
    if (!nuevoEstado || !["Pendiente", "Pagada", "Anulada"].includes(nuevoEstado)) {
        alert("Estado inválido");
        return;
    }

    try {
        const penalizacionRef = doc(db, "penalizaciones", id);
        await updateDoc(penalizacionRef, { estado: nuevoEstado });

        alert("Estado actualizado correctamente");
        cargarPenalizaciones();
    } catch (error) {
        console.error("Error al actualizar estado:", error);
    }
}

// Función para eliminar una penalización
async function eliminarPenalizacion(id) {
    const confirmacion = confirm("¿Estás seguro de eliminar esta penalización?");
    if (!confirmacion) return;

    try {
        await deleteDoc(doc(db, "penalizaciones", id));
        alert("Penalización eliminada correctamente");
        cargarPenalizaciones();
    } catch (error) {
        console.error("Error al eliminar penalización:", error);
    }
}

// Eventos en la tabla para actualizar estado de penalización
document.addEventListener("click", (e) => {
    if (e.target && e.target.classList.contains("btn-editar")) {
        const idPenalizacion = e.target.getAttribute("data-id");
        actualizarEstado(idPenalizacion);
    }
});

// Eventos en la tabla para eliminar penalización
document.addEventListener("click", (e) => {
    if (e.target && e.target.classList.contains("btn-eliminar")) {
        const idPenalizacion = e.target.getAttribute("data-id");
        eliminarPenalizacion(idPenalizacion);
    }
});

// Cargar penalizaciones al iniciar la página
document.getElementById("btnAgregarPenalizacion").addEventListener("click", agregarPenalizacion);
cargarPenalizaciones();
