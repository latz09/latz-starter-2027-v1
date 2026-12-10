'use client';

import { motion } from 'framer-motion';
import { siteTone } from '@/data/config/theme';

const ModalOverlay = ({ children, isOpen, onClose }) => {
	return (
		<>
			{isOpen && (
				<motion.div
					className={`fixed inset-0 ${siteTone.overlay} backdrop-blur-sm flex items-center justify-center z-50`}
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={{ duration: 0.3 }}
					onClick={onClose}
				>
					{children}
				</motion.div>
			)}
		</>
	);
};

export default ModalOverlay;
