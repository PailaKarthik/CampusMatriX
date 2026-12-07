import axiosClient from './axiosClient'

async function request(method, url, data) {
  try {
    const { data: response } = await axiosClient.request({ method, url, data })
    return { success: response.success, data: response.data, message: response.message }
  } catch (error) {
    return { success: false, error: error.response?.data?.message || error.message, status: error.response?.status }
  }
}

export default {
  listByRoom: (roomId) => request('get', `/timetables?roomId=${encodeURIComponent(roomId)}`),
  create: (slot) => request('post', '/timetables', slot),
  update: (id, slot) => request('put', `/timetables/${id}`, slot),
  remove: (id) => request('delete', `/timetables/${id}`),
  /** Replace the whole weekly grid in one request (grid editor save). */
  replaceRoom: (roomId, slots) => request('post', '/timetables/bulk', { roomId, slots }),
  facultyByRoom: (roomId) => request('get', `/rooms/${roomId}/faculty`),
  saveFaculty: (roomId, members) => request('put', `/rooms/${roomId}/faculty`, { members }),
}
