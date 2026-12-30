const params = new URLSearchParams(location.search);
const format = ['tiktok', 'youtube', 'twitch'].includes(params.get('format')) ? params.get('format') : 'twitch';
document.body.classList.add(format === 'twitch' ? 'twitch' : 'video');
if (params.get('preview') === '1') document.body.classList.add('preview');
const scene = params.get('scene') === 'intro' ? 'intro' : 'animated';
document.querySelector('#overlay').src = './campaign/' + format + '-' + scene + '.svg';
