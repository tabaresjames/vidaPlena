// disponibilidad.js

// Initialize Flatpickr for date and time inputs
document.addEventListener('DOMContentLoaded', () => {
    // Date Picker for 'Día de la semana'
    flatpickr("#disponibilidad-dia", {
        dateFormat: "Y-m-d", // Store as YYYY-MM-DD
        minDate: "today" // Prevent selecting past dates
    });

    // Time Pickers for 'Hora Inicio' and 'Hora Fin'
    flatpickr("#disponibilidad-hora-inicio", {
        enableTime: true,
        noCalendar: true,
        dateFormat: "H:i", // Store as HH:MM
        time_24hr: true // Use 24-hour format
    });

    flatpickr("#disponibilidad-hora-fin", {
        enableTime: true,
        noCalendar: true,
        dateFormat: "H:i",
        time_24hr: true
    });

    // Load availabilities initially
    loadDisponibilidades();
});


// Function to add availability
async function addDisponibilidad() {
    const medicoId = document.getElementById('disponibilidad-medico-id').value;
    const diaSemana = document.getElementById('disponibilidad-dia').value; // Now this will be a date string
    const horaInicio = document.getElementById('disponibilidad-hora-inicio').value; // Now this will be a time string
    const horaFin = document.getElementById('disponibilidad-hora-fin').value; // Now this will be a time string

    if (!medicoId || !diaSemana || !horaInicio || !horaFin) {
        alert('Por favor, complete todos los campos de disponibilidad.');
        return;
    }

    try {
        // Generate a simple id_disponibilidad for demonstration.
        const idDisponibilidad = Date.now();

        await db.collection('disponibilidad').add({
            id_medico: parseInt(medicoId),
            dia_semana: diaSemana, // Storing as "YYYY-MM-DD"
            hora_inicio: horaInicio, // Storing as "HH:MM"
            hora_fin: horaFin, // Storing as "HH:MM"
            id_disponibilidad: idDisponibilidad
        });
        alert('Disponibilidad añadida correctamente!');
        loadDisponibilidades(); // Reload the list after adding
        // Clear form fields (optional, Flatpickr might manage this visually)
        document.getElementById('disponibilidad-medico-id').value = '';
        document.getElementById('disponibilidad-dia').value = '';
        document.getElementById('disponibilidad-hora-inicio').value = '';
        document.getElementById('disponibilidad-hora-fin').value = '';

    } catch (e) {
        console.error('Error al añadir disponibilidad: ', e);
        alert('Error al añadir disponibilidad.');
    }
}

// Function to load and display availabilities
async function loadDisponibilidades() {
    const disponibilidadList = document.getElementById('disponibilidades-list');
    disponibilidadList.innerHTML = ''; // Clear previous list

    try {
        const snapshot = await db.collection('disponibilidad').get();
        snapshot.forEach(doc => {
            const data = doc.data();
            const div = document.createElement('div');
            // Displaying the full date and time
            div.innerHTML = `
                ID Médico: ${data.id_medico},
                Fecha: ${data.dia_semana},
                Hora: ${data.hora_inicio}-${data.hora_fin}
                <button onclick="editDisponibilidad('${doc.id}', '${data.id_medico}', '${data.dia_semana}', '${data.hora_inicio}', '${data.hora_fin}')">Editar</button>
                <button onclick="deleteDisponibilidad('${doc.id}')">Eliminar</button>
            `;
            disponibilidadList.appendChild(div);
        });
    } catch (e) {
        console.error('Error al cargar disponibilidades: ', e);
    }
}

// Function to edit availability
async function editDisponibilidad(docId, currentMedicoId, currentDia, currentHoraInicio, currentHoraFin) {
    const newMedicoId = prompt('Editar ID Médico:', currentMedicoId);
    const newDia = prompt('Editar Fecha (YYYY-MM-DD):', currentDia); // Prompt for date string
    const newHoraInicio = prompt('Editar Hora Inicio (HH:MM):', currentHoraInicio); // Prompt for time string
    const newHoraFin = prompt('Editar Hora Fin (HH:MM):', currentHoraFin); // Prompt for time string

    if (newMedicoId !== null && newDia !== null && newHoraInicio !== null && newHoraFin !== null) {
        try {
            await db.collection('disponibilidad').doc(docId).update({
                id_medico: parseInt(newMedicoId),
                dia_semana: newDia,
                hora_inicio: newHoraInicio,
                hora_fin: newHoraFin
            });
            alert('Disponibilidad actualizada correctamente!');
            loadDisponibilidades(); // Reload the list
        } catch (e) {
            console.error('Error al actualizar disponibilidad: ', e);
            alert('Error al actualizar disponibilidad.');
        }
    }
}

// Function to delete availability
async function deleteDisponibilidad(docId) {
    if (confirm('¿Está seguro de que desea eliminar esta disponibilidad?')) {
        try {
            await db.collection('disponibilidad').doc(docId).delete();
            alert('Disponibilidad eliminada correctamente!');
            loadDisponibilidades(); // Reload the list
        } catch (e) {
            console.error('Error al eliminar disponibilidad: ', e);
            alert('Error al eliminar disponibilidad.');
        }
    }
}

// No need for DOMContentLoaded listener here for loadDisponibilidades,
// as it's now called from the Flatpickr initialization.
// document.addEventListener('DOMContentLoaded', loadDisponibilidades);