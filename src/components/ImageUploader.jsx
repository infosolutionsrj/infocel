// src/components/ImageUploader.jsx

import React, { useRef, useState, useEffect } from 'react';
import styles from './ImageUploader.module.css';
import { LuUpload } from 'react-icons/lu';

const ImageUploader = ({ onFileSelect, initialImage = null, label = "Selecionar Imagem" }) => {
    const [preview, setPreview] = useState(initialImage);
    const fileInputRef = useRef(null);

    // Garante que a prévia seja atualizada se a imagem inicial mudar
    useEffect(() => {
        setPreview(initialImage);
    }, [initialImage]);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setPreview(URL.createObjectURL(file));
            onFileSelect(file); // Envia o arquivo para o componente pai
        }
    };

    const handleUploaderClick = () => {
        fileInputRef.current.click(); // Aciona o clique no input escondido
    };

    return (
        <div className={styles.uploaderContainer} onClick={handleUploaderClick}>
            <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleFileChange}
                style={{ display: 'none' }}
            />
            {preview ? (
                <img src={preview} alt="Prévia" className={styles.imagePreview} />
            ) : (
                <div className={styles.placeholder}>
                    <LuUpload size={32} color="#6b7280" />
                    <span>{label}</span>
                </div>
            )}
        </div>
    );
};

export default ImageUploader;