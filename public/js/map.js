const map = new mapboxgl.Map({
    accessToken: mapToken,
    container: "map",
    style: "mapbox://styles/mapbox/standard",
    projection: "globe",
    zoom: 8,
    center: listing.geometry.coordinates
});

map.addControl(new mapboxgl.NavigationControl());

map.scrollZoom.disable();

map.on("style.load", () => {
    map.setFog({});
});


const popup = new mapboxgl.Popup({
    offset: 25
})
.setHTML(`
    <h4>${listing.title}</h4>
    <p>${listing.location}</p>
`);


const marker = new mapboxgl.Marker()
    .setLngLat(listing.geometry.coordinates)
    .setPopup(popup)
    .addTo(map);