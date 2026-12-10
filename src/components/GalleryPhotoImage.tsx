import React,{useState} from 'react';
import type {SalonGalleryPhoto} from '../lib/photoGallery';
import {SALON_IMAGE_URLS} from '../assets/images/responsive';
export const GalleryPhotoImage:React.FC<{photo:SalonGalleryPhoto;className?:string}>=({photo,className})=>{
 const [failed,setFailed]=useState('');
 return <img src={failed===photo.url?(photo.category==='Nails'?SALON_IMAGE_URLS.nailArt:photo.category==='Skin'?SALON_IMAGE_URLS.lashBrow:SALON_IMAGE_URLS.hero):photo.url} alt={photo.title} className={className} loading="lazy" onError={()=>setFailed(photo.url)}/>;
}
