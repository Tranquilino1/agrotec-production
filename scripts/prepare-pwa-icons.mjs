import sharp from 'sharp';

const source = 'public/icons/app-icon-3d.png';
for (const size of [192, 512]) {
  await sharp(source)
    .resize(size, size)
    .png()
    .toFile(`public/icons/icon-${size}x${size}.png`);
  console.log(`icon-${size}x${size}.png generated`);
}
