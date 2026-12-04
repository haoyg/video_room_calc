const examples = document.getElementById('examples');
for (const id of ['round-angle', 'ellipse-angle', 'boardroom']) {
    const template = templates.find(candidate => candidate.id === id);
    if (!template) continue;
    const link = document.createElement('a');
    link.className = 'example';
    const target = new URL('./RoomCalculator.html', location.href);
    target.search = '?x=' + template.url;
    link.href = target.href;
    const image = document.createElement('img');
    image.src = './assets/images/templates/' + template.image;
    image.alt = '';
    const name = document.createElement('span');
    name.textContent = template.name;
    link.append(image, name);
    examples.append(link);
}
document.getElementById('example-section').hidden = !examples.childElementCount;
