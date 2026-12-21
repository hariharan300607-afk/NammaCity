import { useEffect } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { divIcon } from 'leaflet'
import 'leaflet/dist/leaflet.css'

const bengaluru = [12.9716, 77.5946]
const markerIcon = divIcon({
  className: 'nammacity-map-marker',
  html: '<span></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
})

function MapClick({ onChange }) {
  useMapEvents({
    click(event) {
      onChange({ latitude: Number(event.latlng.lat.toFixed(6)), longitude: Number(event.latlng.lng.toFixed(6)) })
    },
  })
  return null
}

function Recenter({ position }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.setView([position.latitude, position.longitude], Math.max(map.getZoom(), 14))
  }, [map, position])
  return null
}

export function LocationPicker({ value, onChange }) {
  const center = value ? [value.latitude, value.longitude] : bengaluru
  const marker = value ? [value.latitude, value.longitude] : null
  return (
    <div className="location-map-wrap">
      <MapContainer center={center} zoom={12} scrollWheelZoom={false} className="location-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClick onChange={onChange} />
        <Recenter position={value} />
        {marker && <Marker position={marker} icon={markerIcon} />}
      </MapContainer>
      <p className="map-instruction">Click the map to add a pin. You can still enter the address above.</p>
    </div>
  )
}

export function ComplaintMap({ latitude, longitude }) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return <div className="map-unavailable"><span>No map pin was added to this report.</span></div>
  }
  const position = [latitude, longitude]
  return (
    <div className="location-map-wrap complaint-map">
      <MapContainer center={position} zoom={15} scrollWheelZoom={false} className="location-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={position} icon={markerIcon} />
      </MapContainer>
    </div>
  )
}
