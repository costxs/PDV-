import { motion } from 'framer-motion';

const title = "Savora";

// Configuração da animação do container do texto
const textContainerVariants = {
    hidden: {
        opacity: 0,
        width: 0,
        transition: { when: "afterChildren", duration: 0.2 }
    },
    visible: {
        opacity: 1,
        width: "auto",
        transition: {
            staggerChildren: 0.08,
            delayChildren: 0.1
        }
    }
};

const letterVariants = {
    hidden: { opacity: 0, x: -10 },
    visible: { opacity: 1, x: 0 }
};

export const AnimatedLogo = () => {
    return (
        <motion.div
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                width: '100%',
                height: '100%'
            }}
            initial="hidden"
            whileHover="visible"
        >
            <motion.div layout style={{ display: 'flex', alignItems: 'center' }}>
                <motion.div layout style={{ marginRight: '8px', display: 'flex' }}>
                    <img src="./logo.png" alt="Logo" style={{ maxHeight: '55px', objectFit: 'contain' }} />
                </motion.div>

                <motion.div
                    variants={textContainerVariants}
                    layout
                    style={{
                        display: 'flex',
                        overflow: 'hidden',
                        whiteSpace: 'nowrap'
                    }}
                >
                    {title.split("").map((letter, index) => (
                        <motion.span
                            key={index}
                            variants={letterVariants}
                            style={{
                                fontSize: '28px',
                                fontWeight: 'bold',
                                color: '#212121',
                                fontFamily: 'sans-serif',
                                marginTop: '4px' // adjusting optical alignment if necessary
                            }}
                        >
                            {letter}
                        </motion.span>
                    ))}
                </motion.div>
            </motion.div>
        </motion.div>
    );
};
