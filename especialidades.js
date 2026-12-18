// especialidades.js

// Function to add a new specialty [cite: 2]
async function addEspecialidad() {
    const nombreEspecialidad = document.getElementById('especialidad-nombre').value;
    const tarifaBase = document.getElementById('especialidad-tarifa').value;

    if (!nombreEspecialidad || !tarifaBase) {
        alert('Por favor, complete todos los campos de especialidad.');
        return;
    }

    try {
        // For now, let's use a simple counter for id_especialidad, or you might query max ID
        // In a real application, you might manage IDs more robustly or rely on Firestore's auto-generated IDs.
        // For demonstration, let's just use the current timestamp as a unique ID for simplicity.
        const idEspecialidad = Date.now();

        await db.collection('especialidades').add({
            id_especialidad: idEspecialidad,
            nombre: nombreEspecialidad,
            tarifa_base: parseFloat(tarifaBase)
        });
        alert('Especialidad añadida correctamente!');
        loadEspecialidades(); // Reload the list
        // Clear form fields
        document.getElementById('especialidad-nombre').value = '';
        document.getElementById('especialidad-tarifa').value = '';
    } catch (e) {
        console.error('Error al añadir especialidad: ', e);
        alert('Error al añadir especialidad.');
    }
}

// Function to load and display specialties [cite: 2]
async function loadEspecialidades() {
    const especialidadesList = document.getElementById('especialidades-list');
    especialidadesList.innerHTML = ''; // Clear previous list

    try {
        const snapshot = await db.collection('especialidades').get();
        snapshot.forEach(doc => {
            const data = doc.data();
            const div = document.createElement('div');
            div.innerHTML = `
                ID: ${data.id_especialidad},
                Nombre: ${data.nombre},
                Tarifa Base: ${data.tarifa_base}
            `;
            especialidadesList.appendChild(div);
        });
    } catch (e) {
        console.error('Error al cargar especialidades: ', e);
    }
}

// Load specialties when the page loads
document.addEventListener('DOMContentLoaded', loadEspecialidades);

// Function to "Ver médicos que tienen esa especialidad" [cite: 2]
// This is a placeholder as it requires data from 'medicos' and 'usuario_especialidades' collections.
// You would typically:
// 1. Get the specialty ID.
// 2. Query the 'usuario_especialidades' collection to find user_ids (medico_ids) associated with that specialty.
// 3. Query the 'usuarios' or 'medicos' collection using those user_ids to get doctor details.
function viewDoctorsBySpecialty(specialtyId) {
    alert('Esta funcionalidad requiere implementar la lógica para consultar las colecciones de usuarios y usuario_especialidades. Ver consola para el ID de especialidad: ' + specialtyId);
    console.log('Function to view doctors by specialty triggered for ID:', specialtyId);
    // Further implementation would go here.
}